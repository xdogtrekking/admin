# DESIGN.md — pointer only

This file holds **no** design tokens or rules.

**Docs is strictly authoritative.** Private repo [`xdogtrekking/docs`](https://github.com/xdogtrekking/docs) → [`design/DESIGN.md`](https://github.com/xdogtrekking/docs/blob/e73f6842ddbabbcb489a9e2ae4ec466830de1840/design/DESIGN.md) (docs commit `e73f6842ddbabbcb489a9e2ae4ec466830de1840`).

That canonical file defines shared tokens, component conventions, **Responsiveness**, Admin density, and **Extraction-first — ABSOLUTE, ZERO TOLERANCE**: every design value must be backed by `design/dembrandt/` extraction (cite source) or marked `UNVERIFIED, proposed, pending Avinash's confirmation`. **UNVERIFIED values must not be treated as decided.** Dembrandt drafts: `docs` → `design/dembrandt/`.

This admin repo holds **pointers only**. The app **consumes** docs tokens in `src/app/globals.css` `:root` (source comment cites docs `e73f684`). It makes **no** local design decisions. Any token or responsiveness change is made in **docs first**, then applied here. Stay in sync with docs on every commit.
