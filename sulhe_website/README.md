# Sulhe, Dubai

The public website (English and Arabic) and the small server in front of Sulhe.

- `client`: React and Vite. Wording is in `src/copy.ts`; the firm's address, phone, email and hours are in `FIRM` at the end of that file. The 3D city is in `src/scene`.
- `server`: serves the site, passes the workspace through, and forwards `/api/v1` to Sulhe with this firm's key. Tests: `npm test`.
- `design`: the approved design the site was built from.

`SITE_BASE=/sulh npm run build` builds for bharatnyay.com/sulh. Leave `SITE_BASE` out for a domain of its own.
Running it and moving it to sulh.com: `accessories/deploy/SERVER.md`.
