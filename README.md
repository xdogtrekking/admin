# XDog Trekking — admin

Private admin app and **Firebase as code** for project `xdogtrekking-799a1`.

- App: Next.js App Router + TypeScript, static export (GitHub Pages / `admin.xdogtrekking.com`).
- Rules: [`firebase/`](./firebase/) is the sole source of truth; the website only references it. See [`FIREBASE_SETUP.md`](./FIREBASE_SETUP.md).
- Design: consume docs tokens only — `xdogtrekking/docs` → `design/DESIGN.md` @ [`e73f684`](https://github.com/xdogtrekking/docs/commit/e73f6842ddbabbcb489a9e2ae4ec466830de1840). See root `DESIGN.md` pointer.

**Do not deploy** Firebase rules or this app unless Avinash explicitly enables it.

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

Optional project-Pages base path (not needed for the custom domain):

```bash
GITHUB_PAGES=true npm run build
```

`public/CNAME` is set to `admin.xdogtrekking.com` for custom-domain Pages.

## Env vars

| Variable | Required |
|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | yes |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | yes |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | yes |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | yes |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | yes |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | yes |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | optional |

## Firebase rules scripts

```bash
npm run firebase:validate
# Deploy stays gated — see FIREBASE_SETUP.md and .github/workflows/firebase-rules.yml
```
