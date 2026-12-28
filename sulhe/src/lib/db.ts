import { Pool, type QueryResultRow } from "pg";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS desk_state (
  id text PRIMARY KEY,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
`;

declare global {
  var __sulhPool: Pool | undefined;
  var __sulhSchemaReady: Promise<void> | undefined;
}

function connectionString() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL is not set. Run: npm run db:up  (or bash scripts/setup-system-db.sh)");
  }
  return url;
}

export function getPool() {
  if (!globalThis.__sulhPool) {
    globalThis.__sulhPool = new Pool({ connectionString: connectionString() });
  }
  return globalThis.__sulhPool;
}

export async function ensureSchema() {
  if (!globalThis.__sulhSchemaReady) {
    globalThis.__sulhSchemaReady = getPool()
      .query(SCHEMA)
      .then(() => undefined);
  }
  await globalThis.__sulhSchemaReady;
}

export async function loadDeskState(id = "default"): Promise<Record<string, unknown> | null> {
  await ensureSchema();
  const result = await getPool().query<{ data: Record<string, unknown> }>(
    "SELECT data FROM desk_state WHERE id = $1",
    [id],
  );
  return result.rows[0]?.data ?? null;
}

export async function saveDeskState(data: unknown, id = "default") {
  await ensureSchema();
  await getPool().query(
    `INSERT INTO desk_state (id, data, updated_at)
     VALUES ($1, $2::jsonb, now())
     ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
    [id, JSON.stringify(data)],
  );
}

export async function query<T extends QueryResultRow>(text: string, params?: unknown[]) {
  await ensureSchema();
  return getPool().query<T>(text, params);
}
