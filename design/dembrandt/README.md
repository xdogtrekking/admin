# Dembrandt drafts — pointer only

**Docs is strictly authoritative.** Canonical Dembrandt files live in the private **xdogtrekking/docs** repo (commit `8d07c576cac4b960d6172e7cf90b5599514e8e3d`):

| Canonical path in docs | Role |
|---|---|
| `design/dembrandt/airbnb.DESIGN.md` | Raw `--design-md` draft |
| `design/dembrandt/airbnb.tokens.json` | DTCG tokens (incl. breakpoints) |
| `design/dembrandt/airbnb.raw.json` | Full `--save-output` extraction |

Canonical trimmed design: [`design/DESIGN.md`](https://github.com/xdogtrekking/docs/blob/8d07c576cac4b960d6172e7cf90b5599514e8e3d/design/DESIGN.md) (includes **Responsiveness** and Admin density).

**Do not recreate** `airbnb.DESIGN.md`, `airbnb.tokens.json`, or `airbnb.raw.json` in this admin repo.

**Regenerate Dembrandt only from the docs repo** (not here):

```bash
npx dembrandt https://www.airbnb.com --design-md --save-output --dtcg
```

Then trim into `docs` → `design/DESIGN.md`. Never paste raw Dembrandt output over the canonical `DESIGN.md`.
