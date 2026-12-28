// Browsers without the Web Speech API (Firefox, and Chromium shells such as Cursor)
// still have the microphone. This listens to that same stream and writes words live,
// so transcription does not open a second mic that would come back silent.

const MODEL_URL = "https://ccoreilly.github.io/vosk-browser/models/vosk-model-small-en-in-0.4.tar.gz";
const LIBRARY_URL = "https://cdn.jsdelivr.net/npm/vosk-browser@0.0.8/dist/vosk.js";

type Recognizer = {
  on(event: "result", cb: (message: { result?: { text?: string } }) => void): void;
  on(event: "partialresult", cb: (message: { result?: { partial?: string } }) => void): void;
  acceptWaveform(buffer: AudioBuffer): void;
  remove(): void;
};

type SpeechModel = {
  KaldiRecognizer: new (sampleRate: number) => Recognizer;
};

type VoskApi = {
  createModel: (url: string, logLevel?: number) => Promise<SpeechModel>;
};

let libraryPromise: Promise<VoskApi> | null = null;
let modelPromise: Promise<SpeechModel> | null = null;
let modelObjectUrl: string | null = null;

function voskApi(): VoskApi | null {
  return (window as unknown as { Vosk?: VoskApi }).Vosk ?? null;
}

function loadLibrary() {
  const ready = voskApi();
  if (ready) return Promise.resolve(ready);
  if (!libraryPromise) {
    libraryPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = LIBRARY_URL;
      script.async = true;
      script.onload = () => {
        const api = voskApi();
        if (api) resolve(api);
        else reject(new Error("Speech library did not start."));
      };
      script.onerror = () => reject(new Error("Could not download the speech library."));
      document.head.appendChild(script);
    });
    libraryPromise.catch(() => {
      libraryPromise = null;
    });
  }
  return libraryPromise;
}

async function cachedModelUrl(onProgress?: (ratio: number) => void) {
  if (modelObjectUrl) {
    onProgress?.(1);
    return modelObjectUrl;
  }
  const cache = await caches.open("sulh-speech-v1");
  let stored = await cache.match(MODEL_URL);
  if (!stored) {
    const remote = await fetch(MODEL_URL);
    if (!remote.ok || !remote.body) throw new Error("Could not download the speech model.");
    const total = Number(remote.headers.get("content-length") || 0);
    const reader = remote.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      chunks.push(value);
      received += value.byteLength;
      if (total) onProgress?.(received / total);
    }
    const parts = chunks.map((chunk) => {
      const copy = new Uint8Array(chunk.byteLength);
      copy.set(chunk);
      return copy;
    });
    stored = new Response(new Blob(parts), { headers: { "Content-Type": "application/gzip" } });
    await cache.put(MODEL_URL, stored.clone());
  }
  onProgress?.(1);
  modelObjectUrl = URL.createObjectURL(await stored.blob());
  return modelObjectUrl;
}

function loadModel(onProgress?: (ratio: number) => void) {
  if (!modelPromise) {
    modelPromise = (async () => {
      const api = await loadLibrary();
      try {
        const local = await cachedModelUrl(onProgress);
        return await api.createModel(local, -1);
      } catch {
        return await api.createModel(MODEL_URL, -1);
      }
    })();
    modelPromise.catch(() => {
      modelPromise = null;
    });
  } else onProgress?.(modelObjectUrl ? 1 : 0);
  return modelPromise;
}

export function watchMicLevel(stream: MediaStream, onLevel: (level: number) => void) {
  if (!stream.getAudioTracks().length) return () => {};
  const audio = new AudioContext();
  void audio.resume();
  const source = audio.createMediaStreamSource(stream);
  const analyser = audio.createAnalyser();
  analyser.fftSize = 512;
  const silent = audio.createGain();
  silent.gain.value = 0;
  source.connect(analyser);
  analyser.connect(silent);
  silent.connect(audio.destination);
  const data = new Uint8Array(analyser.fftSize);
  let frame = 0;
  let last = 0;
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (now - last < 80) return;
    last = now;
    analyser.getByteTimeDomainData(data);
    let peak = 0;
    for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i] - 128) / 128);
    onLevel(Math.min(1, peak * 2.4));
  };
  frame = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(frame);
    source.disconnect();
    void audio.close();
  };
}

export async function startLiveSpeech(options: {
  stream: MediaStream;
  onPartial: (text: string) => void;
  onFinal: (text: string) => void;
  onProgress?: (ratio: number) => void;
  cancelled?: () => boolean;
}) {
  if (!options.stream.getAudioTracks().length) throw new Error("no-audio");
  const audio = new AudioContext();
  let stopped = false;
  let processor: ScriptProcessorNode | null = null;
  let recognizer: Recognizer | null = null;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    try {
      processor?.disconnect();
    } catch {}
    try {
      recognizer?.remove();
    } catch {}
    void audio.close();
  };

  try {
    await audio.resume();
    const model = await loadModel(options.onProgress);
    if (options.cancelled?.()) {
      stop();
      return { stop };
    }
    recognizer = new model.KaldiRecognizer(audio.sampleRate);
    recognizer.on("partialresult", (message) => {
      const text = message.result?.partial?.trim() ?? "";
      if (!stopped) options.onPartial(text);
    });
    recognizer.on("result", (message) => {
      const text = message.result?.text?.trim() ?? "";
      if (!stopped && text) options.onFinal(text);
    });

    const source = audio.createMediaStreamSource(options.stream);
    processor = audio.createScriptProcessor(4096, 1, 1);
    const silent = audio.createGain();
    silent.gain.value = 0;
    processor.onaudioprocess = (event) => {
      if (stopped || !recognizer) return;
      try {
        recognizer.acceptWaveform(event.inputBuffer);
      } catch {}
    };
    source.connect(processor);
    processor.connect(silent);
    silent.connect(audio.destination);
    if (audio.state === "suspended") await audio.resume();
    return { stop };
  } catch (error) {
    stop();
    throw error;
  }
}
