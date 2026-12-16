# Firebase setup (project `xdogtrekking-799a1`)

This private **admin** repo is the **single source of truth** for Firebase as code (Firestore rules, indexes, Storage rules) for project **`xdogtrekking-799a1`**. The public website repo only **references** these files; it must not maintain a parallel copy as the live source.

**Policy**

- Rules live **only** in `firebase/` in this repo.
- The Firebase **console is never the source of truth** — do not edit rules in the console and leave them there; change `firebase/` here and deploy from here.
- **Do not deploy** until the one-time console steps below are done and deploy gating is intentionally enabled.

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
3. Add **phone test numbers** (Authentication → Sign-in method → Phone → Phone numbers for testing) for local/dev OTP without SMS cost.
4. Note **reCAPTCHA** / Phone Auth app verification: for web, Firebase uses reCAPTCHA (invisible or checkbox). Keep authorized domains accurate or OTP will fail in production.
5. **App Check** (optional later): when you turn it on, register the web apps and enforce for Auth/Firestore/Storage only after clients send tokens — do not enforce before the website/admin send App Check tokens.

### Firestore

1. Create **Cloud Firestore** in **production mode** (deny-all until rules deploy).
2. **Region recommendation:** `asia-south1` (Mumbai). **Region is permanent** for the database — choose carefully.
3. Do not paste rules in the console as the long-term source; deploy from this repo when ready.

### Storage

1. **Enable Cloud Storage** for the project (same multi-region / region choice as offered in the console wizard; follow Firebase defaults if unsure).
2. Default rules in the console will be replaced by `firebase/storage.rules` on deploy — do not treat the console editor as canonical.

### Billing (real SMS)

- Phone Auth with real numbers requires the **Blaze** (pay-as-you-go) plan. Test numbers work without sending SMS; production OTP needs Blaze.

---

## 2. Deploy service account (least privilege)

Create a Google Cloud service account used **only** to deploy rules/indexes (not for app runtime):

1. Google Cloud Console → IAM & Admin → Service Accounts → project linked to `xdogtrekking-799a1`.
2. Create e.g. `firebase-rules-deploy@…`.
3. Grant the **minimum** roles needed to deploy Firestore rules/indexes and Storage rules, for example:
   - Firebase Rules Admin (or equivalent Firebase/Firestore/Storage rules deploy roles your org uses)
   - Avoid Owner / Editor.
4. Create a JSON key for that account. Store it only as a GitHub Actions secret — never commit it.

### GitHub secret and variable (this repo)

| Name | Type | Purpose |
|---|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | **Secret** (JSON key contents) | CI auth for deploy |
| `FIREBASE_RULES_DEPLOY_ENABLED` | **Repository variable** | Must be exactly `true` to allow the deploy job |

**Deploy stays OFF** until both are set: secret present **and** `FIREBASE_RULES_DEPLOY_ENABLED == 'true'`. Otherwise CI only runs credential-free validation.

To keep deploy off: leave the variable unset, set it to `false`, or omit the secret.

---

## 3. Local validate and deploy

From the repo root:

```bash
npm install
npm run firebase:validate          # credential-free; no project access
```

When you are ready to push rules live (after console setup):

```bash
# Authenticate as a principal that can deploy rules (gcloud / firebase login
# or GOOGLE_APPLICATION_CREDENTIALS pointing at the deploy SA JSON).
export GOOGLE_APPLICATION_CREDENTIALS=/path/to/firebase-rules-deploy.json
npm run firebase:deploy:rules
```

That runs:

`firebase deploy --config firebase/firebase.json --project xdogtrekking-799a1 --only firestore:rules,firestore:indexes,storage`

Optional emulators (local only; needs Java for the Firestore emulator):

```bash
npm run firebase:emulators
```

---

## 4. CI workflow

`.github/workflows/firebase-rules.yml`:

- Triggers on `push` to `main` when `firebase/**` (or the workflow file) changes, and on `workflow_dispatch`.
- **Always** runs `npm run firebase:validate` (no credentials, no live deploy).
- **Deploy job** runs only if `secrets.FIREBASE_SERVICE_ACCOUNT != ''` **and** `vars.FIREBASE_RULES_DEPLOY_ENABLED == 'true'`.

Scaffold commits must not deploy: leave the enable variable unset/`false`.

---

## 5. Layout

| Path | Role |
|---|---|
| `firebase/firestore.rules` | Firestore security rules |
| `firebase/storage.rules` | Storage security rules |
| `firebase/firestore.indexes.json` | Composite indexes (empty until needed) |
| `firebase/firebase.json` | Firebase CLI config |
| `firebase/.firebaserc` | Default project `xdogtrekking-799a1` |
| `firebase/validate.mjs` | Credential-free structural checks |
| `package.json` | `firebase-tools` scripts |
| `.github/workflows/firebase-rules.yml` | Validate always; deploy gated |

Website and other apps: **reference this repo**; do not fork rules as a second source of truth.
