# DESIGN.md — pointer only

This file holds **no** design tokens or rules.

**Docs is strictly authoritative.** Private repo [`xdogtrekking/docs`](https://github.com/xdogtrekking/docs) → [`design/DESIGN.md`](https://github.com/xdogtrekking/docs/blob/bf4a0a5717d58bd5268445d96bb638b72b116327/design/DESIGN.md) (docs commit `bf4a0a5717d58bd5268445d96bb638b72b116327`).

That canonical file defines shared tokens (including overlay/scrim, text-on-accent, breakpoints, card radius), component conventions, **Responsiveness**, and Admin density. Dembrandt drafts: `docs` → `design/dembrandt/`.

This admin repo holds **pointers only** and may later **consume** those tokens in CSS `:root` (no `:root` here yet). It makes **no** local design decisions. Any token or responsiveness change is made in **docs first**, then applied here. Stay in sync with docs on every commit.
