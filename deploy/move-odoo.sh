#!/bin/bash
# Copies BharatNyay from an Odoo backup into Sulhe. The running Odoo is not touched.
#   ./move-odoo.sh odoo.dump /path/to/filestore/bharatnyay             trial: compares both sides, saves nothing
#   ./move-odoo.sh odoo.dump /path/to/filestore/bharatnyay --save      keeps the result
#   add --replace to load again after an earlier --save. It deletes the cases now in Sulhe first.
set -euo pipefail
cd_to=$(dirname "$(readlink -f "$0")"); dump=$(readlink -f "${1:?the Odoo dump, made with pg_dump -Fc}"); store=$(readlink -f "${2:?the Odoo filestore folder of that database}"); shift 2
[ -f "$dump" ] && [ -d "$store" ] || { echo "Dump or filestore not found" >&2; exit 1; }
cd "$cd_to"; dc=(${COMPOSE:-docker compose})
drop() { "${dc[@]}" exec -T db dropdb -U postgres --if-exists odoo_copy >/dev/null; }
drop; trap drop EXIT
"${dc[@]}" exec -T db createdb -U postgres -O sulhe odoo_copy
"${dc[@]}" exec -T db pg_restore -U postgres --no-owner --no-privileges --role=sulhe -d odoo_copy < "$dump"
tar -C "$store" -c . | "${dc[@]}" run --rm -T --no-deps sulhe bash -c \
  'mkdir /tmp/store && tar -x --no-same-owner -C /tmp/store && ODOO_DATABASE_URL="${DATABASE_URL%/*}/odoo_copy" ODOO_FILESTORE=/tmp/store npm run -s sulhe:import-odoo -- "$@"' import "$@"
