export type City = { size(): void; setRtl(v: boolean): void; move(host: Element): void; point(x: number, y: number): void; frame(u: number, now: number): void; draw(u: number, t: number): void };
export function createScene(canvas: HTMLCanvasElement, o: { low: boolean }): City;
export const dwell: (u: number) => number;
export const STOPS: number;
