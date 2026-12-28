import { Pool, type PoolClient, type QueryResultRow } from "pg";

export type Role = "admin" | "case_manager" | "arbitrator" | "lender" | "borrower";
export type Platform = { id: number; code: string; name: string; url: string };
export type Me = { platform: Platform; role: Role; id: number | null; caseId: string | null; name: string; email: string };
/** A problem the person can fix. Its message is shown on screen. */
export class Bad extends Error { status: number; constructor(status: number, message: string) { super(message); this.status = status; } }

const g = globalThis as unknown as { __sulhePool?: Pool };
export function pool() {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  if (!g.__sulhePool) {
    g.__sulhePool = new Pool({ connectionString, max: Number(process.env.PG_POOL ?? 10) });
    // an idle connection that the database closes (a restart) must not stop the program; the next query opens a new one
    g.__sulhePool.on("error", e => console.error("database connection closed:", e.message));
  }
  return g.__sulhePool;
}
type Run = <T extends QueryResultRow = QueryResultRow>(sql: string, p?: unknown[]) => Promise<T[]>;
/** `q` is limited to what the person may see. `sys` sees the whole platform: use it only for checks and lists that hide the details. */
export type Tx = { q: Run; sys: Run; me: Me; point: <T>(f: () => Promise<T>) => Promise<T> };
const runner = (c: PoolClient): Run => async (sql, p) => (await c.query(sql, p)).rows as never;
async function tx<T>(f: (c: PoolClient) => Promise<T>) {
  const c = await pool().connect();
  try { await c.query("begin"); const r = await f(c); await c.query("commit"); return r; } catch (e) { await c.query("rollback").catch(() => {}); throw e; } finally { c.release(); }
}
/** Trusted work with no person behind it: sign-in, the worker, scripts. */
export const system = <T>(f: (q: Run) => Promise<T>) => tx(c => f(runner(c)));
/** Work for one person. PostgreSQL applies the visibility rules, so a forgotten filter cannot leak another lender's case. */
export const as = <T>(me: Me, f: (t: Tx) => Promise<T>) => tx(async c => {
  const raw = runner(c);
  await raw("select set_config('app.platform',$1,true), set_config('app.role',$2,true), set_config('app.user',$3,true), set_config('app.case',$4,true), set_config('role','sulhe_app',true)", [String(me.platform.id), me.role, String(me.id ?? ""), me.caseId ?? ""]);
  const sys: Run = async (sql, p) => { await raw("select set_config('role','none',true)"); const r = await raw(sql, p); await raw("select set_config('role','sulhe_app',true)"); return r as never; };
  let n = 0;
  const point = async <R>(g: () => Promise<R>) => { const s = `p${++n}`; await raw(`savepoint ${s}`); try { const r = await g(); await raw(`release savepoint ${s}`); return r; } catch (e) { await raw(`rollback to savepoint ${s}`); throw e; } };
  return f({ q: raw, sys, me, point });
});
/** Everything is dated in India, wherever the server runs. */
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
