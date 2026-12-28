import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { sha } from "./auth.ts";
import type { Tx } from "./db.ts";

const dir = () => path.resolve(/* turbopackIgnore: true */ process.env.SULHE_FILES ?? ".sulhe-files");
const at = (s: string) => path.join(/* turbopackIgnore: true */ dir(), s.slice(0, 2), s);
/** Files are stored once, under the hash of their content. */
export async function keep(data: Uint8Array) { const b = Buffer.from(data), s = sha(b), f = at(s); await mkdir(/* turbopackIgnore: true */ path.dirname(f), { recursive: true, mode: 0o700 }); await writeFile(/* turbopackIgnore: true */ f + ".part", b, { mode: 0o600 }); await rename(/* turbopackIgnore: true */ f + ".part", f); return { sha: s, size: b.length }; }
export async function load(s: string) { const b = await readFile(/* turbopackIgnore: true */ at(s)); if (sha(b) !== s) throw new Error(`Stored file ${s} is damaged`); return b; }
export async function attach(run: Tx["q"], platform: number, to: { case?: string; batch?: string }, kind: string, name: string, data: Uint8Array) {
  const { sha: s, size } = await keep(data);
  await run(to.case ? "insert into files (platform_id, case_id, kind, name, size, sha) values ($1,$2,$3,$4,$5,$6) on conflict (case_id, kind) where case_id is not null do update set name = excluded.name, size = excluded.size, sha = excluded.sha, created_at = now()" : "insert into files (platform_id, batch, kind, name, size, sha) values ($1,$2,$3,$4,$5,$6) on conflict (platform_id, batch, kind) where batch is not null do update set name = excluded.name, size = excluded.size, sha = excluded.sha, created_at = now()", [platform, to.case ?? to.batch, kind, name, size, s]);
}
