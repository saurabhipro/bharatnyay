import { parseArgs } from "node:util";
import { pool } from "../db.ts";
import { platform } from "../setup.ts";
const { values: v } = parseArgs({ options: { code: { type: "string" }, name: { type: "string" }, url: { type: "string" }, prefix: { type: "string", default: "BN" } } });
if (!v.code || !v.name || !/^https?:\/\//.test(v.url ?? "")) { console.error("Usage: npm run sulhe:platform -- --code bharatnyay --name BharatNyay --url https://bharatnyay.example"); process.exit(1); }
const { key } = await platform(v.code, v.name, v.url!, v.prefix); console.log(`Front end saved. Put this in its settings; it is shown once and replaces any older key:\nSULHE_PLATFORM=${v.code}\nSULHE_KEY=${key}`); await pool().end();
