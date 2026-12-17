# Dembrandt drafts — pointer only

**Docs is strictly authoritative.** Canonical Dembrandt files live in the private **xdogtrekking/docs** repo (commit `5ba277079a9dfc67a746a58c08a374d9f652c2e7`):

| Canonical path in docs | Role |
|---|---|
| `design/dembrandt/airbnb.DESIGN.md` | Raw `--design-md` draft |
| `design/dembrandt/airbnb.tokens.json` | DTCG tokens (incl. breakpoints) |
| `design/dembrandt/airbnb.raw.json` | Full `--save-output` extraction (Extraction-first — ABSOLUTE, ZERO TOLERANCE source) |
| `design/common.css` | Shared CSS for website + admin (build-time fetch; pin in `scripts/docs-design-pin.mjs`) |

Canonical trimmed design: [`design/DESIGN.md`](https://github.com/xdogtrekking/docs/blob/5ba277079a9dfc67a746a58c08a374d9f652c2e7/design/DESIGN.md).

**Do not recreate** `airbnb.DESIGN.md`, `airbnb.tokens.json`, `airbnb.raw.json`, or `common.css` in this admin repo as a second source of truth. Fetch `common.css` at build/dev only.

**Regenerate Dembrandt only from the docs repo** (not here):

```bash
npx dembrandt https://www.airbnb.com --design-md --save-output --dtcg
```

Then trim into `docs` → `design/DESIGN.md`. Never paste raw Dembrandt output over the canonical `DESIGN.md`.
