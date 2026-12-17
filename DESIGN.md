# DESIGN.md — pointer only

This file holds **no** design tokens or rules.

**Docs is strictly authoritative.** Private repo [`xdogtrekking/docs`](https://github.com/xdogtrekking/docs) → [`design/`](https://github.com/xdogtrekking/docs/tree/5ba277079a9dfc67a746a58c08a374d9f652c2e7/design) (docs commit `5ba277079a9dfc67a746a58c08a374d9f652c2e7`).

- [`design/DESIGN.md`](https://github.com/xdogtrekking/docs/blob/5ba277079a9dfc67a746a58c08a374d9f652c2e7/design/DESIGN.md) — tokens, Responsiveness, Admin density, Extraction-first
- [`design/common.css`](https://github.com/xdogtrekking/docs/blob/5ba277079a9dfc67a746a58c08a374d9f652c2e7/design/common.css) — shared CSS tokens + base styles (build-time fetch only)
- [`design/README.md`](https://github.com/xdogtrekking/docs/blob/5ba277079a9dfc67a746a58c08a374d9f652c2e7/design/README.md) — how to fetch and pin

This admin repo holds **pointers only**. At build/dev, `npm run fetch:common-css` downloads `design/common.css` from the pinned docs commit (`scripts/docs-design-pin.mjs`) into `src/styles/xdog-common.css` (gitignored) and the bundler includes it in the Pages export. The browser never loads the private docs path. Re-pin `DOCS_COMMIT` when adopting a newer docs design commit.
