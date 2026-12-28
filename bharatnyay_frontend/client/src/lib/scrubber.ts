/*
 * FrameScrubber: plays a pre-rendered camera move on a 2D canvas. Every frame is a finished, ray-traced picture,
 * so the browser only copies an image: no live 3D, no shaders, no graphics card needed.
 *
 * TO SWAP THE 3D: put your own numbered frames in /public (see SEQ below) at 1440×810 and change the counts.
 * Any renderer works (Blender, Cinema 4D, or ../render in this repo). To use a live .glb instead, replace the
 * canvases in components/Journey.tsx with a React Three Fiber <Canvas dpr={[1, 2]}>, load the file with drei's
 * useGLTF, and move the camera where seek() is called.
 */
export type Seq = { count: number; url: (i: number) => string; alpha?: boolean };
const pad = (i: number, n: number) => String(i).padStart(n, '0');
export const PER_STOP = 20, STOPS = 6;
export const SEQ = {
  model: { count: 70, url: i => `model/d${pad(i, 2)}.webp`, alpha: true } as Seq, // cut-away courtroom: 0–13 on load, 13–69 on scroll
  room: { count: PER_STOP * (STOPS - 1) + 1, url: i => `frames/f${pad(i, 3)}.webp` } as Seq, // inside the room: a resting view every 20 frames
  phone: { count: 18, url: i => `model/n${pad(i, 2)}.webp`, alpha: true } as Seq,
  file: { count: 24, url: i => `model/c${pad(i, 2)}.webp`, alpha: true } as Seq, // the case file, one full turn
};
const KEEP = 12; // decoded frames held either side of the current one

export class FrameScrubber {
  private blobs: (Blob | undefined)[]; private maps = new Map<number, ImageBitmap>(); private busy = new Set<number>();
  private ctx: CanvasRenderingContext2D; private at = 0; private shown = -1; private dead = false; ready = 0;
  constructor(canvas: HTMLCanvasElement, private seq: Seq, private base: string) { this.ctx = canvas.getContext('2d', { alpha: !!seq.alpha })!; this.blobs = new Array(seq.count); }
  /* coarse to fine: usable after the first quarter arrives, then smoother. `first` frames load before the rest. */
  async load(first: number[] = []) {
    const n = this.seq.count, order = new Set(first); for (const s of [4, 2, 1]) for (let i = 0; i < n; i += s) order.add(i);
    const list = [...order]; let next = 0;
    const worker = async () => { while (next < list.length && !this.dead) { const i = list[next++]; try { const r = await fetch(this.base + this.seq.url(i)); if (r.ok) { this.blobs[i] = await r.blob(); this.ready++; this.want(); } } catch { /* a missing frame is skipped */ } } };
    await Promise.all(Array.from({ length: 6 }, worker));
  }
  seek(f: number) { const i = Math.max(0, Math.min(this.seq.count - 1, Math.round(f))); if (i === this.at && this.shown === i) return; this.at = i; this.want(); this.draw(); }
  private want() {
    for (let d = 0; d <= KEEP; d++) for (const i of d ? [this.at + d, this.at - d] : [this.at]) {
      const b = this.blobs[i]; if (!b || this.maps.has(i) || this.busy.has(i) || this.busy.size > 5) continue;
      this.busy.add(i); createImageBitmap(b).then(m => { this.busy.delete(i); if (this.dead || Math.abs(i - this.at) > KEEP + 4) return m.close(); this.maps.set(i, m); this.draw(); this.want(); }, () => this.busy.delete(i));
    }
    for (const [i, m] of this.maps) if (Math.abs(i - this.at) > KEEP + 4) { m.close(); this.maps.delete(i); }
  }
  private draw() {
    let best = -1; for (const i of this.maps.keys()) if (best < 0 || Math.abs(i - this.at) < Math.abs(best - this.at)) best = i;
    if (best < 0 || best === this.shown) return; this.shown = best; const { canvas } = this.ctx; if (this.seq.alpha) this.ctx.clearRect(0, 0, canvas.width, canvas.height); this.ctx.drawImage(this.maps.get(best)!, 0, 0, canvas.width, canvas.height);
  }
  destroy() { this.dead = true; this.maps.forEach(m => m.close()); this.maps.clear(); }
}
