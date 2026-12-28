#!/bin/bash
# Saves Sulhe's database and files. Keeps 14 days of its own backups; touches nothing else.
set -euo pipefail; umask 077
to=/var/lib/sulhe/backups; t=$(date +%Y-%m-%d_%H%M)
pg_dump -Fc sulhe > "$to/$t.dump.part" && mv "$to/$t.dump.part" "$to/$t.dump"
tar -C /var/lib/sulhe/files -czf "$to/$t.files.tgz.part" . && mv "$to/$t.files.tgz.part" "$to/$t.files.tgz"
find "$to" -maxdepth 1 -type f \( -name '20*.dump' -o -name '20*.files.tgz' \) -mtime +14 -delete
