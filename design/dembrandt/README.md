# Dembrandt drafts

Extraction layer drafts. Root `DESIGN.md` is the source of truth — trim and merge; do not overwrite it with raw output.

## Current draft (Airbnb)

Generated with dembrandt **v0.48.0**:

```bash
npx dembrandt https://www.airbnb.com --design-md --save-output --no-sandbox --no-headed-fallback --slow
```

| File | Role |
|---|---|
| `airbnb.DESIGN.md` | Raw `--design-md` output (used as-is as the draft) |
| `airbnb.tokens.json` | Raw `--save-output` JSON tokens (used as-is as the draft) |
| `2026-12-16T03-37-34-229Z_v0.48.0.json` | Same JSON under Dembrandt's timestamped filename (provenance) |

Refresh by re-running the command above, then merge useful token/motion/radius changes into root `DESIGN.md`.
