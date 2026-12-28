import { parseArgs } from "node:util";
import { pool, system } from "../db.ts";
/* Prints the newest messages from the website's contact form. */
const { values: v } = parseArgs({ options: { platform: { type: "string", default: "bharatnyay" }, last: { type: "string", default: "50" } } });
const list = await system(q => q("select i.* from inquiries i join platforms p on p.id = i.platform_id where p.code = $1 order by i.id desc limit $2", [v.platform, Math.max(1, Number(v.last) || 50)]));
// control characters are removed, because the text comes from strangers and is shown in a terminal
for (const i of list) { for (const [k, x] of Object.entries(i)) if (x !== null && x !== "" && k !== "platform_id") console.log(`${k.padEnd(13)}${x instanceof Date ? x.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : String(x).replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, " ")}`); console.log(""); }
console.log(`${list.length} messages`); await pool().end();
