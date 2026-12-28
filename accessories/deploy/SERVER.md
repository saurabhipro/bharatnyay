# The BharatNyay server (`ssh bharat`)

Live since 17 December 2026. The new site and the Sulhe backend run beside the two Odoo sites. The Docker files in this folder are for a separate server and are not used here.

| What | Where |
|---|---|
| Website and workspace | service `bharatnyay-web`, `/opt/bharatnyay-web`, port 4100 (local only) |
| Sulhe API | service `sulhe`, `/opt/sulhe/app`, port 3100 (local only) |
| Sulhe worker | service `sulhe-worker` |
| Settings | `/etc/sulhe/sulhe.env` (email goes here), `/etc/sulhe/web.env` |
| Database | PostgreSQL database `sulhe`. Odoo's `bharatnyay` and `bb` are separate |
| Files and nightly backups | `/var/lib/sulhe/files`, `/var/lib/sulhe/backups` (14 days, 02:10) |
| Node 24 | `/opt/sulhe/node`. The system's Node 18 is unchanged |
| Copy from before the change | `/root/backups/before-sulhe-20261217`: both Odoo databases, files, nginx and Odoo settings |

nginx sends only the addresses in `/etc/nginx/snippets/bharatnyay-new.conf` to the new app. All others still go to Odoo, so `https://bharatnyay.com/web/login` is the Odoo sign-in as before.

## Daily commands

```
sulhe user --email NAME        # password link for one person, valid once for 72 hours
sulhe user --all               # links for everyone without a password
sulhe inquiries                # messages from the contact form
journalctl -u sulhe -u sulhe-worker -u bharatnyay-web -f
```

## Go back to the Odoo website

In `/etc/nginx/sites-available/bharatnyay`, put `#` before `include snippets/bharatnyay-new.conf;`, then `nginx -t && systemctl reload nginx`. Nothing entered in Sulhe is copied back to Odoo.

## Turn on email

Add `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `SMTP_FROM` to `/etc/sulhe/sulhe.env`, then `systemctl restart sulhe sulhe-worker`.

## Update

Build here, then copy. Never copy `.env` files.

- Website: `npm run build` in `bharatnyay_website/client`, then `rsync -a dist/ bharat:/opt/bharatnyay-web/client/dist/`. No restart.
- Sulhe (folder `backend`): run `/opt/sulhe/backup.sh` as user `sulhe`, build in a clean copy (`npm ci --ignore-scripts`, `npm run build`, `npm prune --omit=dev`), rsync it to `/opt/sulhe/app/`, `chown -R sulhe:sulhe /opt/sulhe/app/.next`, run `sulhe migrate`, then `systemctl restart sulhe sulhe-worker`.

After rsync, move `/opt/sulhe/app/.next/server/route-cache` aside (into the backup folder) before the restart: Next.js otherwise keeps serving pages from the old build.

Workspace portal (since 18 December 2026): `/en/signin`, `/en/workspace/*`, `/_next/*` and `/vendor/bpmn/*` go to Sulhe on port 3100 (`snippets/sulhe-proxy.conf`). `/login` and `/desk` redirect there; the React sign-in and desk stay in the website build, hidden. `/login/reset/*` and `/login/forgot` still open on the website, because password links point there.

Do not run `sulhe import-odoo --save --replace` any more: it deletes the cases in Sulhe.

## Sulhe, the Dubai firm, under /sulh (since 24 December 2026)

A second firm beside BharatNyay: its own website, workspace, cookie (`sulh_session`, only for `/sulh`), platform row (`sulh`) and key. It shares only the Sulhe API, its worker and database. BharatNyay's apps were not changed or restarted for it.

| What | Where |
|---|---|
| Website and the way in | service `sulh-web`, `/opt/sulh/web`, port 4200 (local only) |
| Workspace | service `sulh-portal`, `/opt/sulh/portal`, port 3200 (local only) |
| Settings | `/etc/sulhe/sulh-web.env` (holds the key), `/etc/sulhe/sulh-portal.env`; examples in `accessories/deploy/server` |
| nginx | `snippets/sulh-path.conf`, included once in `sites-available/bharatnyay` |
| Copy from before | `/root/backups/before-sulh-20261224` |

- Take it offline: put `#` before `include snippets/sulh-path.conf;`, then `nginx -t && systemctl reload nginx`.
- Messages from its contact form: `sulhe inquiries --platform sulh`. No email is sent for them.
- Password link: `sulhe user --platform sulh --email NAME`. A new admin: add `--admin EMAIL --name NAME` instead.
- Never run `sulhe platform --code sulh` again without putting the new key in `sulh-web.env`: it replaces the key.
- PDFs, case packs and emailed notices are refused for this firm (`sulhe_website/server/src/app.ts`), because the templates are Indian loan notices that name BharatNyay. Hearing times are checked against India's clock (1.5 hours ahead of Dubai).

### Update it

- Website: `SITE_BASE=/sulh npm run build` in `sulhe_website/client`, then `rsync -a dist/ bharat:/opt/sulh/web/client/dist/`. No restart.
- Its server: rsync `sulhe_website/server/src/`, then `systemctl restart sulh-web`.
- Workspace: in a clean copy of `backend`, `npm ci --ignore-scripts`, `NEXT_PUBLIC_SITE=sulh NEXT_PUBLIC_BASE_PATH=/sulh npm run build`, `npm prune --omit=dev`, rsync to `/opt/sulh/portal/`, `chown -R sulhweb:sulhweb /opt/sulh/portal/.next`, move `.next/server/route-cache` aside, `systemctl restart sulh-portal`. Without the two settings the same code builds BharatNyay's portal.

### Move to sulh.com

1. Point the A record of `sulh.com` and `www.sulh.com` to 202.66.172.237.
2. New nginx site for `sulh.com` with `location / { include snippets/sulh-proxy.conf; }`, then `certbot --nginx -d sulh.com -d www.sulh.com`.
3. Rebuild website and workspace without `SITE_BASE` and `NEXT_PUBLIC_BASE_PATH`; empty both in the env files; restart both services.
4. In the database `sulhe`: `update platforms set url = 'https://sulh.com' where code = 'sulh';` (password links use it).
5. Replace the lines in `sulh-path.conf` with redirects from `/sulh` to `https://sulh.com`.
6. Set `SEARCH_ENGINES=1` when the wording is approved.
