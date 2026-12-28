# BharatNyay website and workspace

React + TypeScript + Tailwind client, Express server. The copy first came from the old Odoo addon `bharatnyay_website` (same name as this folder), which is kept in the git history.

```
client/            Vite app
  public/model/    d00–d69 cut-away courtroom, n00–n17 the same for phones, c00–c23 the turning case file,
                     stack the six law books, b0-00–b5-27 each book opening, leaf00–13 a page turning (all transparent)
  public/frames/   f000.webp … f100.webp, the courtroom camera move (1440×810)
  public/img/room/ s0–s5 tour views, m0–m5 phone views, x0–x4 page views, y0–y7 hearing scenes, plus -card copies
  src/content/     site.ts (page copy), library.ts (what the law books say), hearings.ts (the ten demo
                     hearings), more.ts (why, stages, time limits, questions) and the two SOP rulebooks as JSON
  src/context/     ReduceMotionContext, HearingContext (opens a hearing from anywhere)
  src/lib/         scrubber (frames), scroll (Lenis + ScrollTrigger), router, api
  src/components/  Journey (model and tour), Companion (travelling case file), Curve (gallery of hearings),
                     HearingRoom (the streaming demo), Shelf (the book stack), Faq, CasePath, PinSplit, Header, Footer, InquiryForm
  src/pages/       Home, Inner (features, how it works, ODR, clause, about, contact, legal), Rules
  src/desk/        sign-in, workspace and borrower pages. live.tsx talks to Sulhe, store.tsx holds the sample version for the preview build,
                   data.ts the shapes and the invented cases (preview only)
server/            Express: serves client/dist, passes /api/v1, inquiries and newsletter to Sulhe, sends old Odoo addresses to the new ones
```

The courtroom model, its renderer and the earlier design studies stay in the `bharatnyay-web` project.

## Run

Node 24. Sulhe must be running first, see `../backend/BACKEND.md`.

```
cd client && npm ci && npm run build
cd server && npm ci && SULHE_URL=http://localhost:3000 SULHE_KEY=... npm start     # http://localhost:4000
```

While changing pages, also run `npm run dev` in `client` (http://localhost:5173, /api goes to port 4000).

Server settings: `SULHE_URL`, `SULHE_PLATFORM` (bharatnyay), `SULHE_KEY` (required), `PORT` (4000), `CLIENT_DIST`, `TRUST_PROXY` (number of proxies in front).

`npm run build:preview` in `client` makes a self-contained copy in `dist-preview` with invented cases and no server. Its forms never send anything.

Checks: `npm test` and `npm run typecheck` in `server`. `npm run build` in `client` checks types too. Going live: `../accessories/deploy/GO_LIVE.md`.

## Changing the books and hearings

- **A page in a book:** edit `client/src/content/library.ts`. Each book has three spreads of two pages. The text is real HTML, so it needs no new render,
  but a page only holds about as much as the longest one there now. Spine titles are part of the picture (`render/src/books.js`).
- **A hearing:** edit `client/src/content/hearings.ts`. Each beat has a speaker, a line and, if wanted, a camera picture and an exhibit. Timing follows from the
  number of words. The hearings are scripted demonstrations, not recordings; the note on screen says so. Keep `server/src/seed.ts` in step.

## Changing the 3D

The browser plays finished pictures, so visitors need no graphics card. To replace them:

1. **Same room, new look:** edit `render/src/scene.js` (furniture, materials) or the light list in `render/rt.cpp`, camera stops in
   `render/shots.py`. Then `python3 shots.py stills > stills.txt`, `./go.sh stills.txt 64`, the same for `frames`, and `./encode.sh <folder>`.
   Set `DATA` to a work folder for the shot lists and output. `go.sh` and `dump.mjs` expect three 0.170, esbuild and puppeteer-core in the folder named by `TOOLS`.
2. **Your own render (Blender, Cinema 4D):** export 101 frames at 1440×810 as `client/public/frames/f000.webp` to `f100.webp`.
   Frame 0, 20, 40, 60, 80 and 100 are the resting views. Change `SEQ` and `PER_STOP` in `client/src/lib/scrubber.ts` for another count.
   The cut-away model and case file come from `render/hero.py` (`dio`, `phone`, `file`), rendered with `OPEN=1`. The books come from `render/books.py`, rendered with `OPEN=1 NOLAMP=1 SUNK=.4 FAR=8 EXPO=.95`. Without `frames/`, the tour fades between the stills instead.
3. **A live `.glb`:** install `three @react-three/fiber @react-three/drei`, replace the canvas in `components/Journey.tsx` with an R3F
   `<Canvas dpr={[1, 2]}>`, load the file with `useGLTF`, and move the camera where `seek()` is called.

Models and surface textures are from Poly Haven (CC0).
