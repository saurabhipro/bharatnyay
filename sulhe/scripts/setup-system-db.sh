#!/usr/bin/env bash
# One-time: create the sulh role + database on the system PostgreSQL (port 5432).
set -euo pipefail
cd "$(dirname "$0")/.."

sudo -u postgres psql -v ON_ERROR_STOP=1 <<'SQL'
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'sulh') THEN
    CREATE ROLE sulh LOGIN PASSWORD 'sulh';
  END IF;
END
$$;

SELECT 'CREATE DATABASE sulh OWNER sulh'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'sulh')\gexec

GRANT ALL PRIVILEGES ON DATABASE sulh TO sulh;
SQL

sudo -u postgres psql -d sulh -v ON_ERROR_STOP=1 <<'SQL'
CREATE TABLE IF NOT EXISTS desk_state (
  id text PRIMARY KEY,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON TABLE desk_state TO sulh;
SQL

cat > .env.local <<'EOF'
DATABASE_URL=postgresql://sulh:sulh@127.0.0.1:5432/sulh
EOF

echo "System Postgres ready."
echo "  DATABASE_URL=postgresql://sulh:sulh@127.0.0.1:5432/sulh"
echo "  pgAdmin / psql: host=127.0.0.1 port=5432 db=sulh user=sulh password=sulh"
