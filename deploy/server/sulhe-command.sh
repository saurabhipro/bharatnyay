#!/bin/bash
# Runs a Sulhe command with its settings, for example: sulhe user --email someone@example.in
set -euo pipefail; c=${1:?migrate, platform, user or import-odoo}; shift
set -a; . /etc/sulhe/sulhe.env; set +a; cd /opt/sulhe/app
exec sudo -u sulhe --preserve-env=NODE_ENV,DATABASE_URL,SULHE_FILES,PG_POOL,ODOO_DATABASE_URL,ODOO_FILESTORE /opt/sulhe/node/bin/node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON "src/server/scripts/$c.ts" "$@"
