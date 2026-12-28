import { parseArgs } from "node:util";
import { pool } from "../db.ts";
import { migrate } from "../migrate.ts";
import { importOdoo } from "../odoo.ts";
/* ODOO_DATABASE_URL=postgresql:///bharatnyay ODOO_FILESTORE=/path/filestore/bharatnyay npm run sulhe:import-odoo            (trial, saves nothing)
   ... npm run sulhe:import-odoo -- --save [--replace] */
const { values: v } = parseArgs({ options: { save: { type: "boolean", default: false }, replace: { type: "boolean", default: false }, platform: { type: "string", default: "bharatnyay" } } }), from = process.env.ODOO_DATABASE_URL, filestore = process.env.ODOO_FILESTORE; if (!from || !filestore) { console.error("Set ODOO_DATABASE_URL and ODOO_FILESTORE"); process.exit(1); }
try {
  await migrate(); const r = await importOdoo({ from, filestore, platform: v.platform!, save: v.save!, replace: v.replace! }); console.table(r.table.map(t => ({ what: t.what, "in Odoo": t.odoo, "left out": t.leftOut, "in Sulhe": t.sulhe }))); console.table(r.lenders.map(l => ({ lender: l.lender, "cases Odoo": l.cases[0], "cases Sulhe": l.cases[1], "claims Odoo": l.claim[0], "claims Sulhe": l.claim[1], "charges Odoo": l.charges[0], "charges Sulhe": l.charges[1] })));
  if (r.notes.length) console.log("Please read:\n" + r.notes.map(n => `- ${n}`).join("\n")); console.log(r.ok ? "Both sides match." : "Both sides do NOT match. Check the table above."); console.log(v.save ? "Saved in Sulhe." : "Trial only. Nothing was saved. Add --save to keep it."); if (!r.ok) process.exitCode = 2;
} catch (e) { console.error("Import stopped: " + (e as Error).message); process.exitCode = 1; } finally { await pool().end(); }
