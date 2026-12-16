# Firebase setup (project `xdogtrekking-799a1`)

**Rules source of truth:** private **`xdogtrekking/docs`** → top-level [`firebase/`](https://github.com/xdogtrekking/docs/tree/main/firebase) (Firestore rules, indexes, Storage rules, `firebase.json`, `.firebaserc`, validate script).

This **admin** repo does **not** store rules. It only:

- Runs CI that checks out `docs` read-only (`DOCS_READ_TOKEN`) and validates / optionally deploys from that checkout.
- Consumes public Firebase **client** config via `NEXT_PUBLIC_FIREBASE_*` env vars (see `.env.example`).

The Firebase **console is never the source of truth**. Website and admin reference docs; do not maintain parallel rule copies.

**Do not deploy rules** until console setup is done and deploy gating is intentionally enabled (`FIREBASE_RULES_DEPLOY_ENABLED` + `FIREBASE_SERVICE_ACCOUNT`).

---

## 1. One-time console steps

In [Firebase console](https://console.firebase.google.com/) → project **`xdogtrekking-799a1`**:

### Authentication

1. Enable **Phone** as a sign-in provider (Authentication → Sign-in method → Phone).
2. **Authorized domains** must include at least:
   - `xdogtrekking.github.io`
   - `xdogtrekking.com`
   - `admin.xdogtrekking.com`
   - `localhost`
3. Add **phone test numbers** for local/dev OTP without SMS cost.
4. Keep **reCAPTCHA** / authorized domains accurate or OTP will fail in production.
5. **App Check** (optional later): enforce only after clients send App Check tokens.

### Firestore

1. Create **Cloud Firestore** in **production mode** (deny-all until rules deploy).
2. **Region recommendation:** `asia-south1` (Mumbai). **Region is permanent**.
3. Deploy rules from **docs** `firebase/` via this repo’s gated workflow (or locally against a docs checkout) — not by pasting into the console as the long-term source.

### Storage

1. **Enable Cloud Storage**.
2. Console default rules are replaced when docs `firebase/storage.rules` are deployed.

### Billing (real SMS)

- Real phone OTP needs the **Blaze** plan. Test numbers work without SMS.

---

## 2. GitHub secrets and variables (admin repo)

| Name | Type | Purpose |
|---|---|---|
| `DOCS_READ_TOKEN` | **Secret** | PAT (or fine-grained token) with read access to private `xdogtrekking/docs`. Required for CI to checkout `docs` → `firebase/`. If missing, the rules workflow **skips** validate/deploy cleanly (does not fail). |
| `FIREBASE_SERVICE_ACCOUNT` | **Secret** | Least-privilege deploy SA JSON. Checked inside steps only (never in job-level `if:`). |
| `FIREBASE_RULES_DEPLOY_ENABLED` | **Repository variable** | Must be exactly `true` to allow the deploy job. Leave unset/`false` to keep deploy off. |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Secret or variable | Pages build / runtime client config |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Secret or variable | |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Secret or variable | |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Secret or variable | |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Secret or variable | |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Secret or variable | |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | Secret or variable (optional) | |

**Deploy stays OFF** until `FIREBASE_RULES_DEPLOY_ENABLED == 'true'` **and** `FIREBASE_SERVICE_ACCOUNT` is present (and `DOCS_READ_TOKEN` for the docs checkout).

### Deploy service account (least privilege)

1. GCP IAM → create e.g. `firebase-rules-deploy@…` on the project linked to `xdogtrekking-799a1`.
2. Grant minimum roles to deploy Firestore rules/indexes and Storage rules (not Owner/Editor).
3. JSON key → admin repo secret `FIREBASE_SERVICE_ACCOUNT` only — never commit it.

---

## 3. Local work against docs

Clone or sparse-checkout **docs**, then validate/deploy from **that** tree:

```bash
# example: sibling checkout
git clone git@github.com:xdogtrekking/docs.git ../docs
node ../docs/firebase/validate.mjs

# deploy only when intentionally enabling (needs SA credentials)
cd ../docs/firebase
npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage --project xdogtrekking-799a1
```

Admin `package.json` no longer ships `firebase:*` scripts or a local `firebase/` folder.

---

## 4. CI workflows (admin)

### `.github/workflows/firebase-rules.yml`

- Checks out `xdogtrekking/docs` (`path: docs`, sparse `firebase`) with `secrets.DOCS_READ_TOKEN`.
- Runs `node docs/firebase/validate.mjs` when the token is present; **skips** with a notice if the token is missing.
- Deploy job runs only if `vars.FIREBASE_RULES_DEPLOY_ENABLED == 'true'`; inside the job, skips if `FIREBASE_SERVICE_ACCOUNT` (or `DOCS_READ_TOKEN`) is empty. **No `secrets.*` in job-level `if:`** (that caused prior instant workflow failures).

### `.github/workflows/deploy-pages.yml`

- Builds the Next static export with `NEXT_PUBLIC_FIREBASE_*` from secrets/vars, uploads `out/` (includes `CNAME` → `admin.xdogtrekking.com`), deploys with `actions/deploy-pages`.
