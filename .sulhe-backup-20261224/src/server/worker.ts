import nodemailer, { type Transporter } from "nodemailer";
import { PDFDocument } from "pdf-lib";
import { as, pool, system, today, type Me, type Platform } from "./db.ts";
import { attach } from "./files.ts";
import { paper } from "./pdf.ts";

/* Runs beside the API: builds Case Vault packs and sends queued email. Several may run at once. */
const PACKS: [code: string, file: string, name: string][] = [["notice_1", "notice_1", "Notice 1"], ["hearing_1", "order", "Interim Order 1"], ["award", "award", "Award"]];
const robot = (platform: Platform): Me => ({ platform, role: "admin", id: null, caseId: null, name: "System", email: "" });

export async function packOnce() {
  const [j] = await system(async q => {
    await q("update jobs set state = 'Failed', message = 'The worker stopped. Build again.' where kind = 'pack' and state = 'Running' and beat < now() - interval '10 minutes'");
    return q<{ id: string; batch: string; pid: number; code: string; name: string; url: string }>("update jobs set state = 'Running', beat = now(), message = 'Merging documents' from platforms p where p.id = jobs.platform_id and jobs.id = (select id from jobs where kind = 'pack' and state = 'Queued' order by id for update skip locked limit 1) returning jobs.id::text, jobs.batch, p.id as pid, p.code, p.name, p.url");
  }); if (!j) return false;
  const me = robot({ id: j.pid, code: j.code, name: j.name, url: j.url });
  try {
    const list = await as(me, t => t.q<{ id: string; notice: boolean; ord: string | null; award: boolean }>("select c.id::text, exists(select 1 from notices where case_id = c.id and n = 1) as notice, (select min(o.id)::text from orders o where o.case_id = c.id) as ord, exists(select 1 from awards where case_id = c.id and type = 'Final award') as award from cases c where c.batch = $1 order by c.id", [j.batch])), made: string[] = []; let done = 0;
    for (const [code, file, name] of PACKS) {
      const out = await PDFDocument.create(); let n = 0;
      for (const c of list) { const kind = file === "order" ? c.ord && `order_${c.ord}` : (file === "award" ? c.award : c.notice) && file; if (kind) { const one = await PDFDocument.load((await as(me, t => paper(t, c.id, kind))).data); for (const g of await out.copyPages(one, one.getPageIndices())) out.addPage(g); n++; } if (++done % 15 === 0) await system(q => q("update jobs set done = least(total, $2), beat = now() where id = $1", [j.id, Math.floor(done / PACKS.length)])); }
      if (n) { await system(async q => attach(q, j.pid, { batch: j.batch }, code, `${j.batch} ${name}.pdf`, await out.save())); made.push(`${name}: ${n}`); } else await system(q => q("delete from files where platform_id = $1 and batch = $2 and kind = $3", [j.pid, j.batch, code]));
    }
    await system(async q => { await q("update jobs set state = 'Completed', done = total, message = $2 where id = $1", [j.id, made.length ? `${made.length} packs built (${made.join(", ")})` : "There are no documents in this batch yet"]); await q("insert into packs (platform_id, batch, state, built) values ($1,$2,$3,$4) on conflict (platform_id, batch) do update set state = excluded.state, built = excluded.built", [j.pid, j.batch, made.length ? "Ready" : "Not built", made.length ? today() : null]); });
  } catch (e) { console.error("pack", j.id, e); await system(q => q("update jobs set state = 'Failed', message = $2 where id = $1", [j.id, (e as Error).message.slice(0, 300)])); }
  return true;
}
let box: Transporter | undefined;
export async function mailOnce() {
  if (!process.env.SMTP_HOST) return false;
  const [m] = await system(q => q<{ id: string; case_id: string | null; recipient: string; subject: string; body: string; attach: string | null; tries: number; pid: number; code: string; name: string; url: string }>("update outbox set state = 'sending', tries = tries + 1 from platforms p where p.id = outbox.platform_id and outbox.id = (select id from outbox where state = 'queued' and at <= now() order by id for update skip locked limit 1) returning outbox.id::text, case_id::text, recipient, subject, body, attach, tries, p.id as pid, p.code, p.name, p.url")); if (!m) return false;
  try {
    const port = Number(process.env.SMTP_PORT ?? 587); box ??= nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, requireTLS: port !== 465 && process.env.SMTP_PLAIN !== "1", auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined });
    const f = m.case_id && m.attach ? await as(robot({ id: m.pid, code: m.code, name: m.name, url: m.url }), t => paper(t, m.case_id!, m.attach!)) : null; await box.sendMail({ from: process.env.SMTP_FROM, to: m.recipient, subject: m.subject, text: m.body, attachments: f ? [{ filename: f.name, content: Buffer.from(f.data) }] : [] }); await system(q => q("update outbox set state = 'sent', error = '' where id = $1", [m.id]));
  } catch (e) { const last = m.tries >= 5; await system(q => q("update outbox set state = $2, error = $3, at = now() + $4 * interval '1 minute' where id = $1", [m.id, last ? "failed" : "queued", (e as Error).message.slice(0, 300), 2 ** m.tries])); if (last) console.error("mail", m.id, (e as Error).message); }
  return true;
}
if (process.argv[1]?.endsWith("worker.ts")) {
  let on = true; for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, () => { on = false; }); console.log("Sulhe worker started"); let swept = 0;
  while (on) { try { if (Date.now() - swept > 36e5) { swept = Date.now(); await system(async q => { await q("delete from sessions where until < now()"); await q("delete from resets where until < now()"); await q("delete from attempts where until < now()"); }); } if ((await packOnce()) || (await mailOnce())) continue; } catch (e) { console.error("worker", (e as Error).message); } await new Promise(r => setTimeout(r, 2000)); }
  await pool().end();
}
