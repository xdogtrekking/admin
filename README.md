# XDog Trekking — admin

Private admin app for project `xdogtrekking-799a1`.

- App: Next.js App Router + TypeScript, static export (GitHub Pages / `admin.xdogtrekking.com`).
- **Firebase rules** live in private **`xdogtrekking/docs` → `firebase/`** — this repo does not store them. See [`FIREBASE_SETUP.md`](./FIREBASE_SETUP.md).
- **Firebase web client config** for the admin app is inlined in `src/lib/firebase.ts` (admin web app values — not the website app).
- Design: consume docs tokens only — `xdogtrekking/docs` → `design/DESIGN.md` @ [`e73f684`](https://github.com/xdogtrekking/docs/commit/e73f6842ddbabbcb489a9e2ae4ec466830de1840). See root `DESIGN.md` pointer.

## Local

```bash
npm install
npm run dev
```

Open http://localhost:3000. No `.env.local` is required for the Firebase web client.

```bash
npm run lint    # tsc --noEmit
npm run build   # static export → out/
```

Optional project-Pages base path:

```bash
GITHUB_PAGES=true npm run build
```

`public/CNAME` is `admin.xdogtrekking.com` (also ensured in the Pages workflow).

## CI secrets (admin repo)

| Secret / var | Purpose |
|---|---|
| `DOCS_READ_TOKEN` | Read-only access to private `xdogtrekking/docs` for the rules deploy workflow |
| `FIREBASE_SERVICE_ACCOUNT` | Rules deploy SA JSON (admin secret; never commit) |

Rules deploy: `.github/workflows/firebase-rules.yml` (every push to `main`).  
Pages: `.github/workflows/deploy-pages.yml`.
