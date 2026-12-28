"use client";

import { at } from "@/lib/site";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bot,
  Copy,
  Download,
  FileDown,
  Mail,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Plus,
  Save,
  ScrollText,
  Sparkles,
  Trash2,
  Video,
  VideoOff,
} from "lucide-react";
import { CauseRail, DeskStats, HearingDesk, OrderDesk } from "@/components/admin/bench";
import { Avatar } from "@/components/admin/chat";
import { Shell } from "@/components/admin/Shell";
import { useRegistry } from "@/components/admin/store";
import { chatId, type HearingCode, type Transcript, type TranscriptLine } from "@/data/chat";
import { milestoneName } from "@/data/registry";
import { putBlob } from "@/lib/blobs";
import { DRAFT_KINDS, draftLocal, draftName, transcriptStamp, type DraftKind } from "@/lib/draft";
import { startLiveSpeech, watchMicLevel } from "@/lib/live-speech";
import { localePath, type Locale } from "@/lib/paths";

function tx(locale: Locale, en: string, ar: string) {
  return locale === "ar" ? ar : en;
}

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function makeRecognition(): Recognition | null {
  const scope = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  const Ctor = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

function Tile({ stream, label, muted, mirror }: { stream: MediaStream; label: string; muted?: boolean; mirror?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return (
    <figure className="hr-tile" data-mirror={mirror}>
      <video ref={ref} autoPlay playsInline muted={muted} />
      <figcaption>{label}</figcaption>
    </figure>
  );
}

export function HearingRoom({ locale, id, code }: { locale: Locale; id: string; code: HearingCode }) {
  const registry = useRegistry();
  const { users, me, transcripts, saveTranscript, addUpload, openCompose, notify, viewer } = registry;
  const file = registry.cases.find((item) => item.id === id);
  const transcriptId = `tr-${id}-${code}`;
  const saved = transcripts.find((item) => item.id === transcriptId);
  const meUser = users.find((user) => user.id === me);
  const myName = meUser?.name ?? viewer?.name ?? tx(locale, "You", "أنت");

  const [joined, setJoined] = useState(false);
  const [camera, setCamera] = useState<MediaStream | null>(null);
  const [screen, setScreen] = useState<MediaStream | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [mediaError, setMediaError] = useState("");

  const [lines, setLines] = useState<TranscriptLine[]>(saved?.lines ?? []);
  const [startedAt, setStartedAt] = useState(saved?.startedAt ?? "");
  const [recording, setRecording] = useState(false);
  const [interim, setInterim] = useState("");
  const [speechLang, setSpeechLang] = useState(locale === "ar" ? "ar-AE" : "en-GB");
  const [picked, setSpeaker] = useState("");
  const speaker = picked || myName;
  const [manual, setManual] = useState("");
  const [sttError, setSttError] = useState("");
  const [preparing, setPreparing] = useState(false);
  const [modelProgress, setModelProgress] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [quiet, setQuiet] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [dirty, setDirty] = useState(false);

  const [tab, setTab] = useState<"transcript" | "draft">("transcript");
  const [tray, setTray] = useState(false);
  const [kind, setKind] = useState<DraftKind>("minutes");
  const [draft, setDraft] = useState("");
  const [source, setSource] = useState<"ai" | "local" | "">("");
  const [drafting, setDrafting] = useState(false);

  const recognition = useRef<Recognition | null>(null);
  const sessionRef = useRef<{ stop: () => void } | null>(null);
  const runRef = useRef(0);
  const wantRecording = useRef(false);
  const heardRef = useRef(false);
  const speakerRef = useRef(speaker);
  const startRef = useRef(startedAt);
  const feedRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    speakerRef.current = speaker;
  }, [speaker]);

  const people = useMemo(() => {
    if (!file) return [];
    return Array.from(
      new Set([myName, file.arbitrator, file.caseManager, `${file.lender} (${tx(locale, "Claimant", "المدعي")})`, `${file.customer} (${tx(locale, "Respondent", "المدعى عليه")})`].filter(Boolean)),
    );
  }, [file, myName, locale]);

  const addLine = useCallback((text: string, who = speakerRef.current) => {
    const clean = text.trim();
    if (!clean) return;
    const now = new Date();
    let start = startRef.current;
    if (!start) {
      start = now.toISOString();
      startRef.current = start;
      setStartedAt(start);
    }
    setLines((list) => [...list, { id: chatId(), at: now.toISOString(), offset: now.getTime() - new Date(start).getTime(), speaker: who, text: clean }]);
    setDirty(true);
  }, []);

  useEffect(() => {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight });
  }, [lines.length, interim]);

  useEffect(() => {
    if (!recording || !startedAt) return;
    const timer = window.setInterval(() => setElapsed(Date.now() - new Date(startedAt).getTime()), 1000);
    return () => window.clearInterval(timer);
  }, [recording, startedAt]);

  const stopMedia = useCallback(() => {
    camera?.getTracks().forEach((track) => track.stop());
    screen?.getTracks().forEach((track) => track.stop());
  }, [camera, screen]);

  useEffect(() => () => stopMedia(), [stopMedia]);

  useEffect(
    () => () => {
      runRef.current += 1;
      wantRecording.current = false;
      recognition.current?.stop();
      sessionRef.current?.stop();
    },
    [],
  );

  useEffect(() => {
    if (!camera) return;
    return watchMicLevel(camera, setMicLevel);
  }, [camera]);

  useEffect(() => {
    if (micLevel > 0.02) {
      heardRef.current = true;
      setQuiet(false);
    }
  }, [micLevel]);

  useEffect(() => {
    if (!recording) return;
    heardRef.current = false;
    const timer = window.setTimeout(() => {
      if (!heardRef.current) setQuiet(true);
    }, 7000);
    return () => window.clearTimeout(timer);
  }, [recording]);

  const join = async () => {
    setJoined(true);
    setMediaError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      setCamera(stream);
      if (speechLang.startsWith("ar") && !makeRecognition()) {
        setSttError(
          tx(
            locale,
            "Live Arabic transcription needs Chrome or Edge. Choose English to write what you say in this browser, or type the lines below.",
            "النسخ المباشر للعربية يحتاج Chrome أو Edge. اختر الإنجليزية ليُكتب كلامك في هذا المتصفح، أو اكتب الأسطر أدناه.",
          ),
        );
        return;
      }
      void startRecording(stream);
    } catch {
      setMediaError(tx(locale, "Camera or microphone is blocked or missing. You can still keep the transcript by typing.", "الكاميرا أو الميكروفون محظور أو غير متوفر. يمكنك متابعة المحضر بالكتابة."));
    }
  };

  const toggleMic = () => {
    const next = !micOn;
    camera?.getAudioTracks().forEach((track) => (track.enabled = next));
    setMicOn(next);
    if (!next && (recording || preparing)) stopRecording();
  };

  const toggleCam = () => {
    const next = !camOn;
    camera?.getVideoTracks().forEach((track) => (track.enabled = next));
    setCamOn(next);
  };

  const toggleScreen = async () => {
    if (screen) {
      screen.getTracks().forEach((track) => track.stop());
      setScreen(null);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      stream.getVideoTracks()[0]?.addEventListener("ended", () => setScreen(null));
      setScreen(stream);
    } catch {}
  };

  const startWebSpeech = () => {
    const rec = makeRecognition();
    if (!rec) return false;
    setSttError("");
    rec.lang = speechLang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (event) => {
      let pending = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) addLine(result[0].transcript);
        else pending += result[0].transcript;
      }
      setInterim(pending);
    };
    rec.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        wantRecording.current = false;
        setRecording(false);
        setSttError(tx(locale, "Microphone permission was refused.", "تم رفض إذن الميكروفون."));
      } else if (event.error !== "no-speech" && event.error !== "aborted") {
        wantRecording.current = false;
        setRecording(false);
        setSttError(tx(locale, "The microphone was not heard. Unmute and press Start AI transcript again.", "لم يُسمع الميكروفون. ألغِ الكتم ثم اضغط بدء المحضر الآلي مرة أخرى."));
      }
    };
    rec.onend = () => {
      setInterim("");
      if (wantRecording.current) {
        try {
          rec.start();
        } catch {}
      }
    };
    recognition.current = rec;
    try {
      rec.start();
    } catch {
      return false;
    }
    setRecording(true);
    return true;
  };

  const startRecording = async (stream?: MediaStream) => {
    const media = stream ?? camera;
    const run = ++runRef.current;
    wantRecording.current = false;
    recognition.current?.stop();
    sessionRef.current?.stop();
    sessionRef.current = null;
    wantRecording.current = true;
    setSttError("");
    setQuiet(false);
    setInterim("");
    if (!startRef.current) {
      const now = new Date().toISOString();
      startRef.current = now;
      setStartedAt(now);
    }
    const alive = () => runRef.current === run;
    if (speechLang.startsWith("ar")) {
      if (!startWebSpeech()) {
        wantRecording.current = false;
        setSttError(
          tx(
            locale,
            "Live Arabic transcription needs Chrome or Edge. Choose English to write what you say in this browser, or type the lines below.",
            "النسخ المباشر للعربية يحتاج Chrome أو Edge. اختر الإنجليزية ليُكتب كلامك في هذا المتصفح، أو اكتب الأسطر أدناه.",
          ),
        );
      }
      return;
    }
    if (!media?.getAudioTracks().length) {
      if (!startWebSpeech()) {
        wantRecording.current = false;
        setSttError(tx(locale, "No microphone is available. Allow the mic, or type the lines below.", "لا يوجد ميكروفون. اسمح به، أو اكتب الأسطر أدناه."));
      }
      return;
    }
    setPreparing(true);
    setModelProgress(0);
    try {
      const session = await startLiveSpeech({
        stream: media,
        cancelled: () => !alive(),
        onProgress: (ratio) => {
          if (alive()) setModelProgress(ratio);
        },
        onPartial: (text) => {
          if (alive()) setInterim(text);
        },
        onFinal: (text) => {
          if (!alive()) return;
          addLine(text);
          setInterim("");
        },
      });
      if (!alive()) {
        session.stop();
        return;
      }
      sessionRef.current = session;
      setRecording(true);
    } catch {
      if (!alive()) return;
      if (!startWebSpeech()) {
        wantRecording.current = false;
        setSttError(
          tx(
            locale,
            "Live transcription did not start. Check your connection and press Start AI transcript again, or type the lines below.",
            "لم يبدأ النسخ المباشر. تحقق من الاتصال ثم اضغط بدء المحضر الآلي مرة أخرى، أو اكتب الأسطر أدناه.",
          ),
        );
      }
    } finally {
      if (alive()) setPreparing(false);
    }
  };

  function stopRecording() {
    runRef.current += 1;
    wantRecording.current = false;
    recognition.current?.stop();
    sessionRef.current?.stop();
    sessionRef.current = null;
    setRecording(false);
    setPreparing(false);
    setInterim("");
  }

  const transcript = (): Transcript => ({
    id: transcriptId,
    caseId: id,
    code,
    startedAt: startedAt || new Date().toISOString(),
    endedAt: new Date().toISOString(),
    lines,
  });

  const save = () => {
    if (!lines.length) return;
    saveTranscript(transcript());
    setDirty(false);
    notify(tx(locale, "Transcript saved to the case.", "حُفظ المحضر في القضية."));
  };

  const leave = () => {
    stopRecording();
    stopMedia();
    setCamera(null);
    setScreen(null);
    setJoined(false);
    if (dirty) save();
  };

  const generate = async () => {
    if (!file || !lines.length) return;
    setDrafting(true);
    const body = transcript();
    const lang = locale === "ar" ? "ar" : "en";
    try {
      const response = await fetch(at("/api/ai/draft"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, file, transcript: body, lang }),
      });
      const data = (await response.json().catch(() => ({}))) as { ok?: boolean; text?: string };
      if (data.ok && data.text) {
        setDraft(data.text);
        setSource("ai");
      } else {
        setDraft(draftLocal(kind, file, body, lang));
        setSource("local");
      }
    } catch {
      setDraft(draftLocal(kind, file, body, lang));
      setSource("local");
    }
    setDrafting(false);
  };

  const fileName = () => `${file?.caseNumber.replaceAll("/", "-")}-${kind}.txt`;

  const download = (text: string, name: string) => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  };

  const saveDraft = async () => {
    if (!file || !draft) return;
    const blob = new Blob([draft], { type: "text/plain;charset=utf-8" });
    const uploadId = chatId();
    await putBlob(uploadId, blob);
    addUpload(file.id, {
      id: uploadId,
      name: fileName(),
      size: blob.size,
      type: blob.type,
      category: kind === "notice" ? "Correspondence" : "Other",
      note: `${draftName.en[kind]} drafted from the ${milestoneName.en[code]} transcript`,
      uploadedBy: myName,
      uploadedAt: new Date().toISOString(),
    });
    notify(tx(locale, "Draft saved to the case files.", "حُفظت المسودة في ملفات القضية."));
  };

  if (!file) {
    return (
      <Shell locale={locale}>
        <div className="dk-page">
          <p>{tx(locale, "This case is not in the registry.", "هذه القضية ليست في السجل.")}</p>
        </div>
      </Shell>
    );
  }

  const hearing = milestoneName[locale][code];
  const clockText = transcriptStamp(elapsed);

  const caption = interim || lines.at(-1)?.text || "";

  return (
    <Shell locale={locale}>
      <HearingDesk locale={locale} roomId={file.id} code={code}>
      <div className="dk-page hr-page">
        <header className="hr-top">
          <div>
            <Link href={localePath(locale, `/workspace/matters/${file.id}`)} className="dk-back">
              <ArrowLeft size={13} /> {file.caseNumber}
            </Link>
            <h1>
              {hearing} · {file.customer}
            </h1>
          </div>
          {recording ? (
            <span className="hr-rec">
              <i /> {tx(locale, "Recording transcript", "تسجيل المحضر")} · {clockText}
            </span>
          ) : null}
        </header>
        <DeskStats />
        <CauseRail />

        <section className="hr-stage">
          {joined ? (
            <div className="hr-board">
              <div className="hr-board-main">
                {screen ? <Tile stream={screen} label={tx(locale, "Your screen", "شاشتك")} muted /> : null}
                {camera && camOn ? (
                  <Tile stream={camera} label={`${myName} (${tx(locale, "you", "أنت")})`} muted mirror />
                ) : (
                  <figure className="hr-tile hr-off">
                    <Avatar user={meUser} size={72} />
                    <figcaption>
                      {myName} {micOn ? null : <MicOff size={13} />}
                    </figcaption>
                  </figure>
                )}
                {caption && !tray ? <p className="hr-caption">{speaker}: {caption}</p> : null}
              </div>
              {people.length > 1 ? (
                <div className="hr-strip" aria-label={tx(locale, "People called", "الأشخاص المدعوون")}>
                  {people.slice(1).map((name) => (
                    <figure key={name} className="hr-tile hr-off">
                      <Avatar user={users.find((user) => user.name === name) ?? { id: name, name }} size={48} />
                      <figcaption>
                        {name}
                        <small>{tx(locale, "Waiting to join", "بانتظار الانضمام")}</small>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="hr-lobby">
              <Video size={40} />
              <h2>{tx(locale, `Ready to join ${hearing}?`, `هل أنت جاهز للانضمام إلى ${hearing}؟`)}</h2>
              <p>
                {tx(
                  locale,
                  "Your camera and microphone stay in this browser. As soon as you join, what you say is written live into the transcript. You will not hear your own voice back, so the microphone does not echo.",
                  "تبقى الكاميرا والميكروفون في هذا المتصفح. بمجرد انضمامك يُكتب ما تقوله مباشرةً في المحضر. لن تسمع صوتك حتى لا يحدث صدى.",
                )}
              </p>
              <button type="button" className="dk-btn solid hr-join" onClick={() => void join()}>
                <Video size={16} /> {tx(locale, "Join hearing", "الانضمام إلى الجلسة")}
              </button>
            </div>
          )}
          {mediaError ? <p className="hr-warn">{mediaError}</p> : null}

          {joined ? (
            <div className="hr-controls">
              <button type="button" data-off={!micOn} onClick={toggleMic} title={micOn ? tx(locale, "Mute", "كتم") : tx(locale, "Unmute", "إلغاء الكتم")}>
                {micOn ? <Mic size={18} /> : <MicOff size={18} />}
              </button>
              <button type="button" data-off={!camOn} onClick={toggleCam} title={camOn ? tx(locale, "Camera off", "إيقاف الكاميرا") : tx(locale, "Camera on", "تشغيل الكاميرا")}>
                {camOn ? <Video size={18} /> : <VideoOff size={18} />}
              </button>
              <button type="button" data-on={Boolean(screen)} onClick={() => void toggleScreen()} title={tx(locale, "Share screen", "مشاركة الشاشة")}>
                <MonitorUp size={18} />
              </button>
              <button type="button" className="hr-ai" data-on={recording || preparing} onClick={recording || preparing ? stopRecording : () => void startRecording()}>
                <Bot size={18} />{" "}
                {preparing
                  ? tx(locale, "Starting transcript…", "جارٍ بدء المحضر…")
                  : recording
                    ? tx(locale, "Stop AI transcript", "إيقاف المحضر الآلي")
                    : tx(locale, "Start AI transcript", "بدء المحضر الآلي")}
              </button>
              <button type="button" data-on={tray} onClick={() => setTray((open) => !open)} title={tx(locale, "Transcript", "المحضر")}>
                <ScrollText size={18} />
              </button>
              <button type="button" className="hr-leave" onClick={leave} title={tx(locale, "Leave", "مغادرة")}>
                <PhoneOff size={18} />
              </button>
              <p className="hr-sound" data-hot={micLevel > 0.08}>
                <span className="hr-meter" aria-hidden="true">
                  <i style={{ width: `${Math.round(micLevel * 100)}%` }} />
                </span>
                {preparing
                  ? modelProgress >= 1
                    ? tx(locale, "Starting the microphone…", "جارٍ تشغيل الميكروفون…")
                    : tx(locale, `Loading speech model… ${Math.round(modelProgress * 100)}%`, `جارٍ تحميل نموذج الكلام… ${Math.round(modelProgress * 100)}%`)
                  : recording && quiet
                    ? tx(locale, "No sound yet — speak, or pick the microphone in the browser site settings", "لا صوت بعد — تحدّث، أو اختر الميكروفون من إعدادات الموقع")
                    : recording
                      ? tx(locale, micLevel > 0.08 ? "Hearing you" : "Listening", micLevel > 0.08 ? "نسمعك" : "نستمع")
                      : tx(locale, "Microphone level", "مستوى الميكروفون")}
              </p>
            </div>
          ) : null}
          {tray ? (
        <aside className="hr-side hr-tray">
          <div className="hr-tabs">
            <button type="button" data-on={tab === "transcript"} onClick={() => setTab("transcript")}>
              <ScrollText size={14} /> {tx(locale, "Transcript", "المحضر")} <em>{lines.length}</em>
            </button>
            <button type="button" data-on={tab === "draft"} onClick={() => setTab("draft")}>
              <Sparkles size={14} /> {tx(locale, "Draft", "صياغة")}
            </button>
          </div>

          {tab === "transcript" ? (
            <>
              <div className="hr-opts">
                <label>
                  <span>{tx(locale, "Speaking now", "المتحدث الآن")}</span>
                  <select value={speaker} onChange={(event) => setSpeaker(event.target.value)}>
                    {people.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>{tx(locale, "Language", "اللغة")}</span>
                  <select value={speechLang} disabled={recording} onChange={(event) => setSpeechLang(event.target.value)}>
                    <option value="en-GB">English</option>
                    <option value="ar-AE">العربية</option>
                  </select>
                </label>
              </div>
              {sttError ? <p className="hr-warn">{sttError}</p> : null}
              <ol className="hr-lines" ref={feedRef}>
                {lines.map((line) => (
                  <li key={line.id}>
                    <time>{transcriptStamp(line.offset)}</time>
                    <div>
                      <b>{line.speaker}</b>
                      <p>{line.text}</p>
                    </div>
                    <button
                      type="button"
                      title={tx(locale, "Delete line", "حذف السطر")}
                      onClick={() => {
                        setLines((list) => list.filter((item) => item.id !== line.id));
                        setDirty(true);
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </li>
                ))}
                {interim ? (
                  <li className="hr-interim">
                    <time>{clockText}</time>
                    <div>
                      <b>{speaker}</b>
                      <p>{interim}…</p>
                    </div>
                  </li>
                ) : null}
                {!lines.length && !interim ? (
                  <li className="hr-empty">
                    {preparing
                      ? tx(
                          locale,
                          "Preparing the live transcript. The speech model downloads once, then each phrase appears here as you finish saying it.",
                          "جارٍ تجهيز المحضر المباشر. يُنزَّل نموذج الكلام مرة واحدة، ثم تظهر كل عبارة هنا عند انتهائك من قولها.",
                        )
                      : recording
                        ? tx(
                            locale,
                            "Listening. Speak normally. You will not hear yourself — that keeps the microphone from echoing — and the green bar shows your voice is coming through.",
                            "نستمع. تحدّث بشكل طبيعي. لن تسمع نفسك حتى لا يحدث صدى، والشريط الأخضر يبيّن أن صوتك يصل.",
                          )
                        : tx(
                            locale,
                            "Join and the transcript starts on its own. Speech is written here with timestamps. Pick who is speaking so lines are attributed correctly.",
                            "انضم ليبدأ المحضر تلقائياً. يُكتب الكلام هنا مع التوقيت. اختر المتحدث لتُنسب الأسطر بشكل صحيح.",
                          )}
                  </li>
                ) : null}
              </ol>
              <form
                className="hr-manual"
                onSubmit={(event) => {
                  event.preventDefault();
                  addLine(manual);
                  setManual("");
                }}
              >
                <input value={manual} onChange={(event) => setManual(event.target.value)} placeholder={tx(locale, `Type a line as ${speaker}…`, `اكتب سطراً باسم ${speaker}…`)} />
                <button type="submit" className="dk-btn" disabled={!manual.trim()} title={tx(locale, "Add line", "إضافة سطر")}>
                  <Plus size={14} />
                </button>
              </form>
              <div className="hr-actions">
                <button type="button" className="dk-btn solid" disabled={!lines.length || !dirty} onClick={save}>
                  <Save size={14} /> {dirty ? tx(locale, "Save transcript", "حفظ المحضر") : tx(locale, "Saved", "محفوظ")}
                </button>
                <button
                  type="button"
                  className="dk-btn"
                  disabled={!lines.length}
                  onClick={() => download(lines.map((line) => `[${transcriptStamp(line.offset)}] ${line.speaker}: ${line.text}`).join("\n"), `${file.caseNumber.replaceAll("/", "-")}-${code}-transcript.txt`)}
                >
                  <FileDown size={14} /> .txt
                </button>
                <button type="button" className="dk-btn" disabled={!lines.length} onClick={() => setTab("draft")}>
                  <Sparkles size={14} /> {tx(locale, "Draft from this", "صياغة منه")}
                </button>
              </div>
            </>
          ) : (
            <div className="hr-draft">
              <div className="hr-kinds">
                {DRAFT_KINDS.map((item) => (
                  <button key={item} type="button" data-on={kind === item} onClick={() => setKind(item)}>
                    {draftName[locale === "ar" ? "ar" : "en"][item]}
                  </button>
                ))}
              </div>
              <button type="button" className="dk-btn solid" disabled={!lines.length || drafting} onClick={() => void generate()}>
                <Sparkles size={14} /> {drafting ? tx(locale, "Drafting…", "جارٍ الصياغة…") : tx(locale, "Generate draft from transcript", "إنشاء مسودة من المحضر")}
              </button>
              {!lines.length ? <p className="hr-empty">{tx(locale, "The transcript is empty. Record or type some lines first.", "المحضر فارغ. سجّل أو اكتب بعض الأسطر أولاً.")}</p> : null}
              {source ? (
                <p className="hr-source" data-ai={source === "ai"}>
                  {source === "ai"
                    ? tx(locale, "Drafted by AI from the transcript. Review before issuing.", "صاغه الذكاء الاصطناعي من المحضر. راجعه قبل الإصدار.")
                    : tx(
                        locale,
                        "Drafted on this device from the transcript (no AI key on the server: set OPENAI_API_KEY for full AI drafting). Review before issuing.",
                        "صيغ على هذا الجهاز من المحضر (لا مفتاح ذكاء اصطناعي على الخادم: اضبط OPENAI_API_KEY). راجعه قبل الإصدار.",
                      )}
                </p>
              ) : null}
              {draft ? (
                <>
                  <textarea value={draft} onChange={(event) => setDraft(event.target.value)} dir="auto" />
                  <div className="hr-actions">
                    <button type="button" className="dk-btn solid" onClick={() => void saveDraft()}>
                      <Save size={14} /> {tx(locale, "Save to case", "حفظ في القضية")}
                    </button>
                    <button
                      type="button"
                      className="dk-btn"
                      onClick={() => openCompose({ to: file.email, subject: `${draftName.en[kind]} | Case ${file.caseNumber}`, body: draft, caseId: file.id })}
                    >
                      <Mail size={14} /> {tx(locale, "Email", "بريد")}
                    </button>
                    <button type="button" className="dk-btn" onClick={() => void navigator.clipboard.writeText(draft).then(() => notify(tx(locale, "Copied.", "نُسخ.")))}>
                      <Copy size={14} />
                    </button>
                    <button type="button" className="dk-btn" onClick={() => download(draft, fileName())}>
                      <Download size={14} />
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          )}
        </aside>
          ) : null}
        </section>
        <OrderDesk />
      </div>
      </HearingDesk>
    </Shell>
  );
}
