# XDog Trekking — admin

Private ops app for project `xdogtrekking-799a1`. Live: https://admin.xdogtrekking.com

- App: Next.js App Router + TypeScript, static export (GitHub Pages).
- **Firebase rules** live in private **`xdogtrekking/docs` → `firebase/`** — this repo does not store them. See [`FIREBASE_SETUP.md`](./FIREBASE_SETUP.md).
- **Firebase web client config** for the admin app is inlined in `src/lib/firebase.ts` (admin web app values — not the website app).
- Design: consume docs only — `xdogtrekking/docs` → `design/` @ [`5ba2770`](https://github.com/xdogtrekking/docs/commit/5ba277079a9dfc67a746a58c08a374d9f652c2e7). Shared CSS is `design/common.css` (build-time fetch). See root `DESIGN.md` pointer.

## App

| Path | Status |
|---|---|
| `/` | Phone OTP sign-in (+91) |
| `/dashboard` | Day board + module rail (ops / editor / admin). Riders see deliveries and returns only. |
| `/customers` | Walk-in list and detail (search, IDs, enabled, role) |
| `/roles` | Staff roles only (`ops`, `editor`, `admin`, `rider`) — no search or pager |
| `/products`, `/categories`, `/tags`, `/combos`, `/collections` | Catalogue desk tabs. Each tab is its own path, same pattern as the storefront account tabs. Product and combo status: draft / published / deleted |
| `/analytics` | Staff counts: users (`customers` documents) and products |
| `/bookings` | Route only — not built yet. `/orders` redirects to `/bookings`. |

Phone OTP alone stays `user` and has no portal access. `syncRoleClaim` copies `customers.role` onto the token at sign-in. Staff writes for the catalogue need docs Firestore rules that allow `isStaff()` on `products`, `categories`, `tags`, `collections`, and `combos`. Combos live in Firestore `combos/{id}`.

## Local

```bash
npm install
# Needs DOCS_READ_TOKEN (or a local docs clone) to fetch design/common.css
export DOCS_READ_TOKEN=…   # Contents: Read on xdogtrekking/docs
# Or: sibling ../docs, /agent/repos/docs, or DOCS_REPO_PATH pointing at a docs checkout
npm run dev
```

Open http://localhost:3000. No `.env.local` is required for the Firebase web client. `predev` / `prebuild` run `npm run fetch:common-css`, which writes gitignored `src/styles/xdog-common.css` from the pinned docs commit (`scripts/docs-design-pin.mjs`). With a local docs clone and no token, the working-tree `design/common.css` is used.

```bash
npm run lint    # tsc --noEmit
npm run build   # fetch common.css + static export → out/
```

Optional project-Pages base path (`/admin`):

```bash
GITHUB_PAGES=true npm run build
```

`public/CNAME` is `admin.xdogtrekking.com` (also ensured in the Pages workflow).

## Deploy

Push to `main`.

- Pages: `.github/workflows/deploy-pages.yml` (Node 24, fetch pinned `design/common.css`, then build)
- Rules: `.github/workflows/firebase-rules.yml` (checkout docs → validate + deploy)

**Required secret for Pages:** `DOCS_READ_TOKEN` — fine-grained PAT with **Contents: Read** on **`xdogtrekking/docs` only**. Without it the Pages build fails on purpose so a site without the shared stylesheet is not published.

## Config

- `src/components/nav/` — dashboard module rail
- `src/components/catalog/` — catalogue desk (products, categories, tags, combos, collections)
- `src/lib/firebase.ts` — admin Firebase web client (inlined)
- `src/lib/catalog/` — catalogue types, pricing, pageSlug, storefront URL helpers
- `scripts/docs-design-pin.mjs` — docs commit pin for `design/common.css`

## CI secrets (admin repo)

| Secret / var | Purpose |
|---|---|
| `DOCS_READ_TOKEN` | Read-only access to private `xdogtrekking/docs` for rules deploy **and** fetching `design/common.css` on Pages builds |
| `FIREBASE_SERVICE_ACCOUNT` | Rules deploy SA JSON (admin secret; never commit) |
