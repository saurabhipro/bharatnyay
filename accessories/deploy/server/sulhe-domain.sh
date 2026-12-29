#!/bin/bash
# Puts Sulhe on its own domain, once the domain points to this server:   sulhe-domain example.com
# Only looks, changes nothing:                                           sulhe-domain example.com --check
# Goes back to bharatnyay.com/sulh:                                      sulhe-domain --undo
# BharatNyay's and Bharat Laundary's nginx sites are not edited. The address /sulh then leads to the new domain.
set -euo pipefail; cd /
SITE=/etc/nginx/sites-available/sulhe LINK=/etc/nginx/sites-enabled/sulhe OLD=/etc/nginx/snippets/sulh-path.conf KEEP=/etc/nginx/snippets/sulh-path.conf.before-domain
url() { runuser -u postgres -- psql -d sulhe -qAt -v ON_ERROR_STOP=1 -v u="$1" <<<"update platforms set url = :'u' where code = 'sulh';"; }
reload() { nginx -t 2>/dev/null && systemctl reload nginx; }
undo() { rm -f "$LINK"; if [ -f "$KEEP" ]; then cp "$KEEP" "$OLD"; fi; reload; url https://bharatnyay.com/sulh; }
[ "$(id -u)" = 0 ] || { echo "Run this as root."; exit 1; }
if [ "${1:-}" = --undo ]; then undo; echo "Sulhe is at https://bharatnyay.com/sulh again."; exit; fi

D=$(tr 'A-Z' 'a-z' <<<"${1:-}"); D=${D#www.}
[[ $D =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ ]] || { echo "Usage: sulhe-domain example.com [--check]"; exit 1; }
case $D in bharatnyay.com|*.bharatnyay.com|bharatlaundary.com|*.bharatlaundary.com) echo "$D is used by another site on this server."; exit 1;; esac
PUBLIC=${PUBLIC_IP:-202.66.172.237}
look() { dig +short +time=3 +tries=2 "$2" "$1" @1.1.1.1 | grep -E '^[0-9a-f.:]+$' | sort -u | paste -sd' '; }
A=$(look "$D" A || true) A6=$(look "$D" AAAA || true) W=$(look "www.$D" A || true) W6=$(look "www.$D" AAAA || true)
echo "$D       A: ${A:-none}   AAAA: ${A6:-none}"; echo "www.$D   A: ${W:-none}   AAAA: ${W6:-none}"; echo "This server: $PUBLIC"
[ "$A" = "$PUBLIC" ] && [ -z "$A6" ] || { echo "Not ready: $D must have one A record, $PUBLIC, and no AAAA record. New records can take up to an hour."; exit 1; }
NAMES=("$D"); if [ "$W" = "$PUBLIC" ] && [ -z "$W6" ]; then NAMES+=("www.$D"); else echo "www.$D does not point here, so only $D is set up. Run this again when it does."; fi
[ "${2:-}" = --check ] && { echo "Ready."; exit; }

for s in sulh-domain-portal sulh-domain-web; do systemctl is-active -q $s || { echo "The service $s is not running."; exit 1; }; done
[ -f "$KEEP" ] || cp "$OLD" "$KEEP"
trap 'echo "Something failed. Going back to bharatnyay.com/sulh."; undo' ERR
cat > "$SITE" <<N
# Sulhe on its own domain. Written by /usr/local/bin/sulhe-domain; certbot adds the certificate.
server {
    listen 80;
    listen [::]:80;
    server_name ${NAMES[*]};
    client_max_body_size 30M;
    access_log /var/log/nginx/sulhe.access.log;
    error_log /var/log/nginx/sulhe.error.log;
    location / { include snippets/sulh-domain-proxy.conf; }
}
N
ln -sf "$SITE" "$LINK"; nginx -t; systemctl reload nginx
certbot --nginx --non-interactive --agree-tos --redirect --expand --keep-until-expiring --cert-name "$D" $(printf -- '-d %s ' "${NAMES[@]}")
code=$(curl -s -o /dev/null -w '%{http_code}' --resolve "$D:443:127.0.0.1" "https://$D/en"); [ "$code" = 200 ]
url "https://$D"
cat > "$OLD" <<N
# Sulhe moved to its own domain. The old way is kept in sulh-path.conf.before-domain; go back with: sulhe-domain --undo
location = /sulh { return 302 https://$D/; }
location ^~ /sulh/ { rewrite ^/sulh/(.*)\$ https://$D/\$1 redirect; }
N
nginx -t; systemctl reload nginx; trap - ERR
echo "Done: https://$D"
