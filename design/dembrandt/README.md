# Dembrandt drafts

Previous drafts extracted from an older reference site were removed (16 Dec 2026 theme change: Airbnb-only).

Generate a fresh draft from Airbnb and trim it against root `DESIGN.md` (do not overwrite root `DESIGN.md` with raw output):

```bash
npx dembrandt https://www.airbnb.com --design-md
```

Save the trimmed `DESIGN.md` and any JSON tokens in this folder (e.g. `airbnb.DESIGN.md`, `airbnb.tokens.json`). Root `DESIGN.md` remains the source of truth.
