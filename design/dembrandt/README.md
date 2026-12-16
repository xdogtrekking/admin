# Dembrandt drafts — pointer only

**Docs is strictly authoritative.** Canonical Dembrandt files live in the private **xdogtrekking/docs** repo (commit `a3c173000e72fae198d18275313c9a55b365be66`):

| Canonical path in docs | Role |
|---|---|
| `design/dembrandt/airbnb.DESIGN.md` | Raw `--design-md` draft |
| `design/dembrandt/airbnb.tokens.json` | DTCG tokens (incl. breakpoints) |
| `design/dembrandt/airbnb.raw.json` | Full `--save-output` extraction (Extraction-first — ABSOLUTE, ZERO TOLERANCE source) |

Canonical trimmed design: [`design/DESIGN.md`](https://github.com/xdogtrekking/docs/blob/a3c173000e72fae198d18275313c9a55b365be66/design/DESIGN.md) (includes **Responsiveness**, Admin density, **Extraction-first — ABSOLUTE, ZERO TOLERANCE**; values without extraction are `UNVERIFIED` and must not be treated as decided).

**Do not recreate** `airbnb.DESIGN.md`, `airbnb.tokens.json`, or `airbnb.raw.json` in this admin repo.

**Regenerate Dembrandt only from the docs repo** (not here):

```bash
npx dembrandt https://www.airbnb.com --design-md --save-output --dtcg
```

Then trim into `docs` → `design/DESIGN.md`. Never paste raw Dembrandt output over the canonical `DESIGN.md`.
