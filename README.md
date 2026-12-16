# XDog Trekking — admin

Private admin app for project `xdogtrekking-799a1`.

- App: Next.js App Router + TypeScript, static export (GitHub Pages / `admin.xdogtrekking.com`).
- **Firebase rules** live in private **`xdogtrekking/docs` → `firebase/`** — this repo does not store them. See [`FIREBASE_SETUP.md`](./FIREBASE_SETUP.md).
- Design: consume docs tokens only — `xdogtrekking/docs` → `design/DESIGN.md` @ [`e73f684`](https://github.com/xdogtrekking/docs/commit/e73f6842ddbabbcb489a9e2ae4ec466830de1840). See root `DESIGN.md` pointer.

**Do not deploy** Firebase rules unless Avinash enables the gated workflow vars/secrets.

## Local

```bash
cp .env.example .env.local
# Fill NEXT_PUBLIC_FIREBASE_* from Firebase console → Project settings → Your apps.
# Do not hardcode values and do not copy credentials from the website repo.

npm install
npm run dev
```

Open http://localhost:3000. Without env vars the landing page shows **Firebase not configured** instead of crashing.

```bash
npm run lint    # tsc --noEmit
npm run build   # static export → out/
```

Optional project-Pages base path:

```bash
GITHUB_PAGES=true npm run build
```

`public/CNAME` is `admin.xdogtrekking.com` (also ensured in the Pages workflow).

## Env vars (local `.env.local` / CI secrets or vars)

| Name | Required |
|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | yes |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | yes |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | yes |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | yes |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | yes |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | yes |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | optional |

## CI secrets (admin repo)

| Secret / var | Purpose |
|---|---|
| `DOCS_READ_TOKEN` | Read-only access to private `xdogtrekking/docs` for rules validate/deploy workflow |
| `NEXT_PUBLIC_FIREBASE_*` | Injected into the Pages build (secrets preferred; vars also accepted) |
| `FIREBASE_SERVICE_ACCOUNT` | Optional; rules deploy SA JSON (deploy stays off until enabled) |
| `FIREBASE_RULES_DEPLOY_ENABLED` | Repo **variable**; must be `true` to run the rules deploy job |

Rules validate: `.github/workflows/firebase-rules.yml` (skips cleanly if `DOCS_READ_TOKEN` is missing).  
Pages: `.github/workflows/deploy-pages.yml`.
