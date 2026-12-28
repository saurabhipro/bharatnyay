# BharatNyay on Sulhe: plan

> Folder names changed on 28 December 2026: `sulhe` is now `backend`, `bharatnyay_frontend` is now `bharatnyay_website`, and `deploy` is in `accessories`. The text below uses the old names.

Goal: one backend (Sulhe) holding all data, with a separate front end for each brand. BharatNyay is the first to go live.

## Progress, 16 December 2026

Steps 0 to 4 below are built: the React app is in `bharatnyay_frontend/`, and the backend in `sulhe/src/server/` (see `sulhe/BACKEND.md`). Step 5 was rehearsed on a copy of the local Odoo database and both sides matched; it still has to be done with the live data. Step 6 is prepared in `deploy/GO_LIVE.md`. Differences from the plan: files are kept in a folder on the server, not S3; Sulhe's own screens are still a demo, not a super-admin console; notice codes are stored readable, because staff print them on notices.

The rest of this page is the original plan.

## Where things stood at the start

| Part | Today |
|---|---|
| Public website | New React design finished as a preview. The live site is still Odoo (`bharatnyay_website`). |
| Login and workspace | Live in Odoo (`bharatnyay_core`, `bharatnyay_account`). New React pages designed, on invented data. |
| Sulhe | Next.js workspace with tenants, workflow, hearings, billing and PDF screens. It works as a demo, not yet as a backend. |

What Sulhe lacks today, from its code:

1. **Any password works.** `StaffSignIn.tsx` checks only that it has four characters, and the session is kept in the browser.
2. **The data API is open.** `/api/desk` returns and overwrites everything for anyone who can reach it.
3. **All data is one JSON record** (`desk_state`, row `default`). Two people saving at once overwrite each other, and tenants are not separated.
4. **Permissions run in the browser only** (`canSeeCase`, `ROLE_ACCESS`).
5. **Uploaded files stay in one person's browser** (IndexedDB).
6. **The mail and AI routes have no sign-in check.**

Until 1 to 6 are fixed, Sulhe must not hold real borrower data or be reachable from the internet.

## Target

```
bharatnyay.in   React front end ─┐
sulh site       its own front end ─┼─> Sulhe API ─> PostgreSQL + file storage
next brand      its own front end ─┘        └─> worker: email, SMS, PDFs, imports, reminders
```

- **Platform** = a brand (BharatNyay, Sulh). Chosen from the web address.
- **Tenant** = a lender on that brand. Every record carries `platform_id` and `tenant_id`.
- **The server decides access.** Each query is limited to the signed-in person's platform, tenant and role, and PostgreSQL row-level security repeats the rule as a second lock.
- Each front end calls `/api` on its own address, which is passed to Sulhe. Sign-in cookies then stay on that brand's domain.
- Sulhe's own screens stay as the super-admin console for platforms and tenants.

## Repository layout

```
bharatnyay_addons/
  bharatnyay_core, _account, _website    Odoo, unchanged until switch-over
  bharatnyay_frontend/                   new React app (website + workspace)
  sulhe/                                 backend
```

`sulhe/` has its own git history and most of it is uncommitted. Commit it first. Keep it as a separate repository linked here, because other brands will use it too.

## Data: Odoo to Sulhe

| Odoo | Sulhe table | Note |
|---|---|---|
| `res.company` (lender) | `tenants` | under platform `bharatnyay` |
| `res.users` + role | `users`, `memberships` | passwords are not copied; each person sets a new one |
| `bharat.loan` | `cases` | `emirate` in Sulhe becomes `state`; add batch, product class, write-off, Lok Adalat fields |
| `bharat.loan.notice.line` | `notices` | QR token and code stored hashed, with expiry and a limit on tries |
| `bharat.loan.hearing.line`, arbitrator blockouts | `hearings`, `blockouts` | the database refuses two hearings in one arbitrator's slot |
| interim orders, award documents | `orders`, `awards` | a signed award can never be changed |
| `bharat.loan.postal.dispatch`, post office status | `dispatches`, `dispatch_statuses` | keeps the billable and lock flags |
| billing events, products | `charges`, `rates` | at most one pending charge per case and stage |
| `account.move` | `invoices`, `invoice_lines` | see decision 2 |
| PDFs | `files` | in file storage, opened by short-lived links |
| `bharat.process.run` | `jobs` | run by the worker |
| messages | `events` | only ever added to; also the audit trail |

## Steps

**0. Designs (this delivery).** Website final; login and workspace pages in the artifact. *Done when:* you approve the pages.

**1. React app into this repository.** Create `bharatnyay_frontend` from the approved design. The live build keeps the Odoo login until step 4. *Done when:* it builds and passes the same checks from here.

**2. Make Sulhe a real backend.** Real tables and migrations, sign-in with hashed passwords and server sessions, password reset, role and tenant rules on the server, file storage, worker. Close the open routes. *Done when:* automated tests show one lender cannot read another's case by any route.

**3. Move the BharatNyay rules.** Stage order, case-manager and arbitrator assignment, postal billing, slot booking, notice PDFs, Excel imports, Case Vault, invoices. Sulhe already has parts of these. *Done when:* the same sample batch gives the same stages and charges in Odoo and Sulhe.

**4. Connect the front end.** Replace the sample store (`client/src/desk/store.tsx`) with API calls, page by page: sign-in, cases, case page, hearings, borrower pages, billing, vault, masters. Contact form and newsletter go to Sulhe too. *Done when:* all five roles work end to end on a test server.

**5. Trial import.** Copy Odoo data to the test server, compare counts, stages and amounts per lender, then let one lender's team use it. *Done when:* totals match and you sign off.

**6. Go live.** Freeze Odoo changes, run the final import, point the domain at the new front end, keep Odoo read-only. Old addresses such as `/bn/respond/<token>` must keep working because they are printed on posted notices. Going back means pointing the domain at Odoo again; that is only safe before new data is entered in Sulhe, so the first day is watched closely.

**7. Next brand.** Add a platform record, a front end with its own name and colours, and its tenants. No new backend.

Steps 1 and 2 can start together. Step 4 needs both.

## Server for go-live

Docker containers on one server to begin with: web proxy with HTTPS, front end, Sulhe API, worker, PostgreSQL. Files in S3-compatible storage. Nightly database backups, with a restore tested before go-live. A separate test server with no real borrower data.

## Decisions needed

1. **Where will it run?** Recommended: a cloud server in India, since this is borrower and legal data.
2. **Accounting.** Recommended: Sulhe raises charges and invoices, and Odoo Accounting stays for GST, ledgers and payments until a later phase. Rebuilding accounting would delay launch.
3. **Video hearings.** Sulhe's room opens a local camera but has no connection between two people yet. Odoo uses its own meeting link or an outside one. Recommended: use an established video service first.
4. **Do borrowers get accounts?** Recommended: start with the notice link and a one-time code by SMS, with accounts later.
5. **Email, SMS and WhatsApp providers** for BharatNyay, and who owns those accounts.

## Fix in Odoo now, before any move

- `/bharat/cases` finds a person's loans by **matching their name**, so two people with similar names can see each other's loans.
- `/bn/respond/<token>` has **no limit on wrong codes**. Anyone who has the link can keep trying until the 6-digit code matches.
