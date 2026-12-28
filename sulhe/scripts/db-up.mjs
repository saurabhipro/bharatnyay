#!/usr/bin/env node
/**
 * Ensures a Postgres database is reachable for the app.
 * 1) Uses DATABASE_URL / .env.local if it already connects
 * 2) Otherwise starts an embedded Postgres on 5433 and writes .env.local
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import EmbeddedPostgres from "embedded-postgres";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envPath = path.join(root, ".env.local");
const dataDir = path.join(root, ".postgres-data");
const EMBEDDED_PORT = 5433;
const EMBEDDED_URL = `postgresql://postgres:sulh@127.0.0.1:${EMBEDDED_PORT}/sulh`;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS desk_state (
  id text PRIMARY KEY,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
`;

function readEnvLocal() {
  if (!fs.existsSync(envPath)) return "";
  const match = fs.readFileSync(envPath, "utf8").match(/^DATABASE_URL=(.+)$/m);
  return match?.[1]?.trim().replace(/^["']|["']$/g, "") || "";
}

async function tryConnect(url) {
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 2500 });
  try {
    await client.connect();
    await client.query(SCHEMA);
    await client.end();
    return true;
  } catch {
    try {
      await client.end();
    } catch {
      /* ignore */
    }
    return false;
  }
}

function writeEnv(url) {
  const other = fs.existsSync(envPath)
    ? fs
        .readFileSync(envPath, "utf8")
        .split("\n")
        .filter((line) => line && !line.startsWith("DATABASE_URL="))
        .join("\n")
    : "";
  fs.writeFileSync(envPath, `DATABASE_URL=${url}${other ? `\n${other}` : ""}\n`);
}

async function startEmbedded() {
  const cluster = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: "postgres",
    password: "sulh",
    port: EMBEDDED_PORT,
    persistent: true,
    autoRehydrateSymlinks: true,
    postgresFlags: [`-c`, `listen_addresses=127.0.0.1`, `-c`, `port=${EMBEDDED_PORT}`],
    onLog: (message) => {
      const text = String(message);
      if (/error|fatal|ready to accept/i.test(text)) console.log("[postgres]", text.trim());
    },
    onError: (err) => console.error("[postgres]", err),
  });

  // Stale pid/socket from a previous crash can hang startup.
  for (const stale of ["postmaster.pid", path.join("/tmp", `.s.PGSQL.${EMBEDDED_PORT}.lock`)]) {
    const target = path.isAbsolute(stale) ? stale : path.join(dataDir, stale);
    try {
      if (fs.existsSync(target)) fs.unlinkSync(target);
    } catch {
      /* ignore */
    }
  }

  if (!fs.existsSync(path.join(dataDir, "PG_VERSION"))) {
    console.log("Initialising embedded Postgres…");
    await cluster.initialise();
  }

  console.log(`Starting embedded Postgres on port ${EMBEDDED_PORT}…`);
  await cluster.start();
  console.log("Postgres process started, verifying connection…");

  try {
    await cluster.createDatabase("sulh");
  } catch {
    /* already exists */
  }

  const ok = await tryConnect(EMBEDDED_URL);
  if (!ok) throw new Error("Embedded Postgres started but connection failed");
  writeEnv(EMBEDDED_URL);
  console.log("Embedded Postgres ready:", EMBEDDED_URL);
  console.log("(Keeping this process alive so the database stays up. Stop with Ctrl+C.)");

  const shutdown = async () => {
    try {
      await cluster.stop();
    } catch {
      /* ignore */
    }
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  // Stay alive; Next runs in another process and reads .env.local
  await new Promise(() => {});
}

async function main() {
  const fromEnv = process.env.DATABASE_URL || readEnvLocal();
  if (fromEnv && (await tryConnect(fromEnv))) {
    writeEnv(fromEnv);
    console.log("Using existing Postgres:", fromEnv.replace(/:[^:@/]+@/, ":****@"));
    return;
  }

  // Prefer system Postgres if the sulh role was created (scripts/setup-system-db.sh)
  const systemUrl = "postgresql://sulh:sulh@127.0.0.1:5432/sulh";
  if (await tryConnect(systemUrl)) {
    writeEnv(systemUrl);
    console.log("Using system Postgres on port 5432");
    return;
  }

  console.log("System Postgres is not set up for this app yet.");
  console.log("  Optional (uses your installed Postgres): bash scripts/setup-system-db.sh");
  console.log("  Falling back to embedded Postgres for local development…");
  await startEmbedded();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
