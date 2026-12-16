# DESIGN.md — pointer only

This file holds **no** design tokens or rules.

**Docs is strictly authoritative.** Private repo [`xdogtrekking/docs`](https://github.com/xdogtrekking/docs) → [`design/DESIGN.md`](https://github.com/xdogtrekking/docs/blob/bc717a17236b9698e2ac07306e3746c0e1a219b4/design/DESIGN.md) (docs commit `bc717a17236b9698e2ac07306e3746c0e1a219b4`).

That canonical file defines shared tokens (including `--radius-card: 20px`, `--radius-none: 0`, `--content-max: 1128px`, overlay/scrim, text-on-accent, breakpoints), component conventions (1:1 product cards with 20px radius — square means aspect ratio, not zero radius), **Responsiveness**, Admin density, and the **Extraction-first** rule. Dembrandt drafts: `docs` → `design/dembrandt/`.

This admin repo holds **pointers only** and may later **consume** those tokens in CSS `:root` (no `:root` here yet). It makes **no** local design decisions. Follow docs’ Extraction-first rule when proposing gaps. Any token or responsiveness change is made in **docs first**, then applied here. Stay in sync with docs on every commit.
