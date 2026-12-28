import { pool } from "../db.ts";
import { migrate } from "../migrate.ts";
const done = await migrate(); console.log(done.length ? `Applied: ${done.join(", ")}` : "The database is up to date."); await pool().end();
