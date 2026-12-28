# Sulhe backend

One database and one API for several front ends. `platform` = a front end or brand (BharatNyay). `tenant` = a lender on it. Server set-up and the data move are in `../accessories/deploy/GO_LIVE.md`.

```
src/server/
  migrations/   SQL, applied in order by name. Never edit one that has run on a server; add the next number
  db.ts         as(me, ...) runs a query with that person's rights; system(...) has full rights
  auth.ts       passwords, sessions, password links, limits on tries
  api.ts        every address under /api/v1
  rules.ts      what people can do: move, post, book, order, award, invoice ...
  shape.ts      what each role receives
  sheet.ts      Excel and CSV imports        pdf.ts    notices, orders, awards, statements
  masters.ts    users, lenders, rates, lists mail.ts   outgoing messages
  worker.ts     Case Vault packs and email   odoo.ts   copy from Odoo
  test/         npm test (makes and drops its own database; needs a local PostgreSQL)
```

**Access rules apply twice.** The code checks the role, and PostgreSQL row-level security (role `sulhe_app`) filters every row. Use `t.q` for anything a person asked for. `t.sys` skips the second check, so never return its rows directly.

## Run locally

Node 24 and PostgreSQL 16 or newer.

```
export DATABASE_URL=postgresql:///sulhe SULHE_FILES=.sulhe-files
createdb sulhe && npm ci && npm run sulhe:migrate
npm run sulhe:platform -- --code bharatnyay --name BharatNyay --url http://localhost:4000   # prints the key
npm run sulhe:user -- --admin you@example.in --name "Your name"                             # prints a password link
npm run build && npm start        # and in another window: npm run sulhe:worker
```

## Add another front end

1. `npm run sulhe:platform -- --code newbrand --name "New Brand" --url https://... --prefix NB`
2. Its own server passes `/api/v1/*` to Sulhe and adds `x-sulhe-platform`, `x-sulhe-key`, `x-forwarded-for` and `x-forwarded-proto`. `bharatnyay_website/server/src/app.ts` is the example. The key must never reach the browser.
3. Requests that change something need the header `x-bn: 1`.

## The demo screens

Sulhe's own workspace pages still use sample data through `/api/desk`, `/api/mail/*` and `/api/ai/draft`. Those routes have no sign-in, so they are closed in production. `SULHE_DEMO=1` opens them; never set it on a server with real data.
