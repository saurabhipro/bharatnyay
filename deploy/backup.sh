#!/bin/bash
# Saves the database and the stored files. "loop" does it every day at about 02:00 India time.
set -euo pipefail; umask 077
once() {
  local t; t=$(TZ=Asia/Kolkata date +%Y-%m-%d_%H%M)
  pg_dump -h db -U postgres -Fc sulhe > "/backups/$t.dump.part" && mv "/backups/$t.dump.part" "/backups/$t.dump"
  tar -C /files -czf "/backups/$t.files.tgz.part" . && mv "/backups/$t.files.tgz.part" "/backups/$t.files.tgz"
  find /backups -maxdepth 1 -type f \( -name '20*.dump' -o -name '20*.files.tgz' \) -mtime "+${KEEP_DAYS:-14}" -delete
  echo "Backup $t saved"
}
if [ "${1:-}" != loop ]; then once; exit; fi
while true; do
  now=$(date +%s); next=$(TZ=Asia/Kolkata date -d '02:00' +%s); if [ "$next" -le "$now" ]; then next=$((next + 86400)); fi
  sleep $((next - now)); once || echo "BACKUP FAILED" >&2
done
