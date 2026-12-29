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
- Workspace: in a clean copy of `backend`, `npm ci --ignore-scripts`, `NEXT_PUBLIC_SITE=sulh NEXT_PUBLIC_BASE_PATH=/sulh NEXT_PUBLIC_DEMO_ACCOUNTS=1 npm run build`, `npm prune --omit=dev`, rsync to `/opt/sulh/portal/`, `chown -R sulhweb:sulhweb /opt/sulh/portal/.next`, move `.next/server/route-cache` aside, `systemctl restart sulh-portal`. Without the two settings the same code builds BharatNyay's portal.

### Its own domain (sulh-me.com, live since 29 December 2026)

A second copy, built for the root of a domain, already runs beside the one for `/sulh`: services `sulh-domain-web` (port 4201) and `sulh-domain-portal` (port 3201), files in `/opt/sulh-domain`, settings in `/etc/sulhe/sulh-domain-*.env`. Both copies use the same API and database.

1. The domain is sulh-me.com (BigRock). At its DNS provider: A record for `@` and for `www`, both to 202.66.172.237. Remove other A, AAAA and forwarding records for these two names. Leave MX and TXT.
2. `sulhe-domain example.com --check` says whether the records are right. It changes nothing.
3. `sulhe-domain example.com` makes the nginx site and the certificate, sets the address used in password links, and sends `/sulh` to the new domain. `sulhe-domain --undo` goes back.
4. Set `SEARCH_ENGINES=1` in `sulh-domain-web.env` when the wording is approved.

To update this copy, do the steps above without `SITE_BASE` and with `NEXT_PUBLIC_BASE_PATH=` empty, into `/opt/sulh-domain`, and restart its two services.

### Demo data

- `sulhe demo` fills Sulhe with invented cases and three public accounts (`admin@`, `manager@`, `arbitrator@sulhe.example`). `sulhe-demo.timer` repeats it every night at 03:30. It never touches BharatNyay and stops if it finds a case or client that it did not make.
- Builds need `NEXT_PUBLIC_DEMO_ACCOUNTS=1` for the demo sign-in buttons. `DEMO=1` in both web env files stops these accounts from adding people, changing lists or loading files.
- Before the first real case: `systemctl disable --now sulhe-demo.timer`, `sulhe demo --remove`, `DEMO=0` in both web env files, build both portals without `NEXT_PUBLIC_DEMO_ACCOUNTS`, restart.
- BharatNyay is one of the demo tenants inside Sulhe, with invented cases. Never link its real cases here while the demo accounts are public.
- Copies from before: `/root/backups/before-sulhe-demo-20261229`, `/root/backups/before-sulhe-tenant-20261229`.

### Workflow (since 29 December 2026)

Both portals read one file, `backend/public/vendor/bpmn/Arbitration-Workflow.bpmn`: it gives the diagram and the stage table (29 stages, 71 days). To change the process, replace that file and build both portals. The registry still stores eight stages per case; `backend/src/lib/live-flow.ts` says where each one stands on the diagram, so check that list when step ids in the file change. Copy from before: `/root/backups/before-workflow-20261229` (both portals; database dump of 12:21 in `/var/lib/sulhe/backups`).
