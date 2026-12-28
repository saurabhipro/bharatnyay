import { secret, sha } from "./auth.ts";
import { system } from "./db.ts";

/** The eight stages and the post office statuses of bharatnyay_core. Rates and days are set afterwards under Masters. */
export const STAGES: [code: string, name: string, bill: string][] = [["commencement", "Commencement", "never"], ["notice_1", "Notice 1", "delivery"], ["notice_2", "Notice 2", "exit"], ["notice_3", "Notice 3", "exit"], ["hearing_1", "Hearing 1", "delivery"], ["hearing_2", "Hearing 2", "exit"], ["hearing_3", "Hearing 3", "exit"], ["award", "Award", "delivery"]];
const STATUSES: [string, boolean, boolean, boolean][] = [["Dispatched", false, false, false], ["In transit", false, false, false], ["POD received", true, false, false], ["Delivered", true, true, false], ["RRN locked", true, true, true], ["Returned undelivered", false, false, false]];
/** Adds a front end, or gives an existing one a new key and address. Returns the key, which is stored only as a hash. */
export async function platform(code: string, name: string, url: string, prefix = "BN") {
  const key = secret(); const id = await system(async q => {
    const [p] = await q<{ id: number }>("insert into platforms (code, name, url, prefix, key_hash) values ($1,$2,$3,$4,$5) on conflict (code) do update set name = excluded.name, url = excluded.url, key_hash = excluded.key_hash returning id", [code, name, url.replace(/\/+$/, ""), prefix, sha(key)]);
    for (const [i, [c, n, b]] of STAGES.entries()) await q("insert into stages (platform_id, code, name, seq, bill) values ($1,$2,$3,$4,$5) on conflict do nothing", [p.id, c, n, i + 1, b]);
    for (const [i, [n, d, b, l]] of STATUSES.entries()) await q("insert into post_statuses (platform_id, name, seq, delivered, bills, locks) values ($1,$2,$3,$4,$5,$6) on conflict do nothing", [p.id, n, (i + 1) * 10, d, b, l]); return p.id;
  }); return { id, key };
}
