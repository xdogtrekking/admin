# XDog Trekking — admin

Private admin app for project `xdogtrekking-799a1`.

- App: Next.js App Router + TypeScript, static export (GitHub Pages / `admin.xdogtrekking.com`).
- **Firebase rules** live in private **`xdogtrekking/docs` → `firebase/`** — this repo does not store them. See [`FIREBASE_SETUP.md`](./FIREBASE_SETUP.md).
- **Firebase web client config** for the admin app is inlined in `src/lib/firebase.ts` (admin web app values — not the website app).
- Design: consume docs only — `xdogtrekking/docs` → `design/` @ [`b89a260`](https://github.com/xdogtrekking/docs/commit/b89a260d307a71ebf0c488668c683c716405d931). Shared CSS is `design/common.css` (build-time fetch). See root `DESIGN.md` pointer.

## Local

```bash
npm install
# Needs DOCS_READ_TOKEN (or a local docs clone with the pinned commit) to fetch design/common.css
export DOCS_READ_TOKEN=…   # Contents: Read on xdogtrekking/docs
npm run dev
```

Open http://localhost:3000. No `.env.local` is required for the Firebase web client. `predev` / `prebuild` run `npm run fetch:common-css`, which writes gitignored `src/styles/xdog-common.css` from the pinned docs commit (`scripts/docs-design-pin.mjs`).

```bash
npm run lint    # tsc --noEmit
npm run build   # fetch common.css + static export → out/
```

Optional project-Pages base path:

```bash
GITHUB_PAGES=true npm run build
```

`public/CNAME` is `admin.xdogtrekking.com` (also ensured in the Pages workflow).

## CI secrets (admin repo)

| Secret / var | Purpose |
|---|---|
| `DOCS_READ_TOKEN` | Read-only access to private `xdogtrekking/docs` for rules deploy **and** fetching `design/common.css` on Pages builds |
| `FIREBASE_SERVICE_ACCOUNT` | Rules deploy SA JSON (admin secret; never commit) |

Rules deploy: `.github/workflows/firebase-rules.yml` (every push to `main`).  
Pages: `.github/workflows/deploy-pages.yml` (fetches pinned `design/common.css`, then builds).
