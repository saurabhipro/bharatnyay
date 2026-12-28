import { parseArgs } from "node:util";
import { resetLink } from "../auth.ts";
import { pool, system, type Platform } from "../db.ts";
/* Makes the first admin, or password links for people who cannot get one by email. Links work once, for 72 hours. */
const { values: v } = parseArgs({ options: { platform: { type: "string", default: "bharatnyay" }, admin: { type: "string" }, name: { type: "string" }, email: { type: "string" }, all: { type: "boolean" } } });
const [p] = await system(q => q<Platform>("select id, code, name, url from platforms where code = $1", [v.platform])); if (!p) { console.error("Add the front end first: npm run sulhe:platform"); process.exit(1); }
if (v.admin) await system(q => q("insert into users (platform_id, role, name, email) values ($1,'admin',$2,$3)", [p.id, v.name ?? "Admin", v.admin!.toLowerCase()]));
const email = v.admin ?? v.email; if (!email && !v.all) { console.error("Use --admin you@example.in --name 'Your name', or --email someone@example.in, or --all for everyone without a password"); process.exit(1); }
const list = await system(q => q<{ id: number; name: string; email: string }>(`select id, name, email from users where platform_id = $1 and active and ${email ? "lower(email) = lower($2)" : "password is null and $2::text is null"} order by name`, [p.id, email ?? null])); if (!list.length) console.log("Nobody found.");
for (const u of list) console.log(`${u.name} <${u.email}>\n  ${await resetLink(p, u.id, 72)}`); await pool().end();
