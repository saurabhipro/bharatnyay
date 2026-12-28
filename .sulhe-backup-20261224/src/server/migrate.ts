import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { system } from "./db.ts";

/** Applies the SQL files that this database does not have yet, in order. */
export async function migrate(dir = path.join(process.cwd(), "src/server/migrations")) {
  const done: string[] = [];
  await system(async q => {
    await q("select pg_advisory_xact_lock(718281)"); await q("create table if not exists sulhe_migrations (name text primary key, at timestamptz not null default now())");
    const had = new Set((await q<{ name: string }>("select name from sulhe_migrations")).map(r => r.name));
    for (const f of (await readdir(dir)).filter(x => x.endsWith(".sql")).sort()) if (!had.has(f)) { await q(await readFile(path.join(dir, f), "utf8")); await q("insert into sulhe_migrations (name) values ($1)", [f]); done.push(f); }
  });
  return done;
}
