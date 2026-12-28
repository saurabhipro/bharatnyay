#!/bin/bash
# Runs once, when the database volume is new. Sulhe gets its own login that is not a superuser.
set -euo pipefail
psql -v ON_ERROR_STOP=1 -U postgres -v pw="$SULHE_DB_PASSWORD" <<'SQL'
create role sulhe login createrole password :'pw';
-- the limited role that requests run as; it must exist before a backup can be restored
create role sulhe_app nologin;
grant sulhe_app to sulhe with admin option;
create database sulhe owner sulhe;
SQL
