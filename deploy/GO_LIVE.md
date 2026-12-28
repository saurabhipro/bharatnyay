# Going live: BharatNyay on Sulhe

One Linux server runs everything in Docker: the website and workspace (`web`), the backend (`sulhe`), its `worker`, the database (`db`), HTTPS (`proxy`) and daily backups (`backup`). Only ports 80 and 443 are open to the internet.

Needed: a server with Docker and Docker Compose (4 GB of memory or more to build the images), the website's domain, and an SMTP account for email.

Run all commands in this folder (`deploy/`).

## 1. Prepare the server

```
cp .env.example .env
openssl rand -hex 24      # run twice, for the two passwords in .env
```

Fill in `SITE_DOMAIN`, both passwords and the SMTP lines. Leave `SULHE_KEY` empty for now.

Use a test address first, for example `new.bharatnyay.example`, and point it at the server.

```
docker compose build
docker compose up -d db sulhe worker
docker compose exec sulhe npm run -s sulhe:platform -- --code bharatnyay --name BharatNyay --url https://YOUR-DOMAIN
```

The last command prints `SULHE_KEY`. Put it in `.env`, then start the rest:

```
docker compose up -d
docker compose ps         # sulhe, web and db must say "healthy"
```

`--url` is the address printed in notices and emails. Running the command again changes the address **and makes a new key**, so update `.env` and run `docker compose up -d` each time.

## 2. Rehearse the data move

On the Odoo server, make a copy of the database and the stored files:

```
pg_dump -Fc ODOO_DATABASE > odoo.dump
tar -czf filestore.tgz -C /path/to/odoo/filestore ODOO_DATABASE
```

Bring both to this server, unpack the second one, and run the trial. It saves nothing.

```
./move-odoo.sh odoo.dump /path/to/ODOO_DATABASE
```

It prints Odoo and Sulhe side by side: cases, notices, hearings, charges, and the claim total per lender. It must end with **Both sides match**. Read the notes under the table too. Then keep the result for testing:

```
./move-odoo.sh odoo.dump /path/to/ODOO_DATABASE --save
```

These copies hold borrower data. Delete them from both servers when you no longer need them.

**Emails can now reach real borrowers.** During testing, leave `SMTP_HOST` empty, or use only cases you made yourself with your own email address.

## 3. Let people in

Passwords are not copied from Odoo. Everyone chooses a new one from a link that works once, for 72 hours.

```
docker compose exec sulhe npm run -s sulhe:user -- --email admin@example.in    # one person
docker compose exec sulhe npm run -s sulhe:user -- --all                       # everyone without a password
```

Send each link only to its owner. People whose Odoo login is a name, not an email address, need one: the admin sets it under Masters, Users. Without it they cannot reset a password.

No admin yet? `... sulhe:user -- --admin you@example.in --name "Your name"` makes one.

Check with one person per role:

- [ ] Admin: upload a small sheet, move a case, open the notice PDF, make an invoice
- [ ] Case manager: sees only their own cases
- [ ] Arbitrator: writes an award and uploads the signed PDF
- [ ] Lender: sees only their own cases and can change nothing
- [ ] Borrower: scan the code on a notice, enter the 6 digits, choose a slot

## 4. Go-live day

1. Tell people that Odoo is closed, and **stop the Odoo service**, so nothing is entered there any more.
2. Make a fresh `odoo.dump` and filestore copy (step 2).
3. `./move-odoo.sh odoo.dump /path/to/ODOO_DATABASE --save --replace`. This **deletes the cases now in Sulhe**, including test cases, and loads the final ones. Never use `--replace` once real work has started in Sulhe.
4. Check **Both sides match**, and keep the printed table.
5. Set `SITE_DOMAIN` to the real domain. Run the `sulhe:platform` command with the real address, and put the new key in `.env`.
6. Point the domain's DNS at this server, then run `docker compose up -d`. The HTTPS certificate is made automatically once the domain points here.
7. Open an old printed notice link. `/bn/respond/...` links from Odoo keep working.

**Going back:** point the domain at the Odoo server and start Odoo again. This is clean only until someone enters new data in Sulhe, because nothing is copied back.

## 5. Looking after it

| Task | Command |
|---|---|
| See what is running | `docker compose ps` |
| Read messages | `docker compose logs -f sulhe worker web` |
| Update after a code change | `docker compose exec backup bash /backup.sh`, then `docker compose up -d --build` |
| Back up now | `docker compose exec backup bash /backup.sh` |

Backups run daily at 02:00 India time into `backups/` and are kept for 14 days. They are on the same server, so **also copy that folder to another place every day**. Keep it private: it holds everything.

To restore a backup onto a new, empty setup (after step 1's `docker compose up -d db`):

```
docker compose exec -T db pg_restore -U postgres --clean --if-exists -d sulhe < backups/DATE.dump
docker compose run --rm -T --no-deps sulhe tar -xz -C /data/files < backups/DATE.files.tgz
docker compose up -d
```

To show Sulhe's own pages on their own address, copy `sites/sulhe.caddy.example` to `sites/sulhe.caddy`, set the name, and run `docker compose restart proxy`. Its workspace is still a demo with sample data.

## Not connected yet

- **SMS and WhatsApp.** Nothing is sent. Odoo logged "SMS sent" without sending either.
- **Video.** The case manager pastes a link from any video service when booking a hearing.
- **Tax invoices.** Sulhe makes a statement before tax. GST invoices and ledgers stay in Odoo Accounting.
- **Digital signature.** The arbitrator downloads the award, signs it, and uploads the signed PDF.
