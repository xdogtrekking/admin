# DESIGN.md — pointer only

This file holds **no** design tokens or rules.

**Docs is strictly authoritative.** Private repo [`xdogtrekking/docs`](https://github.com/xdogtrekking/docs) → [`design/`](https://github.com/xdogtrekking/docs/tree/b89a260d307a71ebf0c488668c683c716405d931/design) (docs commit `b89a260d307a71ebf0c488668c683c716405d931`).

- [`design/DESIGN.md`](https://github.com/xdogtrekking/docs/blob/b89a260d307a71ebf0c488668c683c716405d931/design/DESIGN.md) — tokens, Responsiveness, Admin density, Extraction-first
- [`design/common.css`](https://github.com/xdogtrekking/docs/blob/b89a260d307a71ebf0c488668c683c716405d931/design/common.css) — shared CSS tokens + base styles (build-time fetch only)
- [`design/README.md`](https://github.com/xdogtrekking/docs/blob/b89a260d307a71ebf0c488668c683c716405d931/design/README.md) — how to fetch and pin

This admin repo holds **pointers only**. At build/dev, `npm run fetch:common-css` downloads `design/common.css` from the pinned docs commit (`scripts/docs-design-pin.mjs`) into `src/styles/xdog-common.css` (gitignored) and the bundler includes it in the Pages export. The browser never loads the private docs path. Re-pin `DOCS_COMMIT` when adopting a newer docs design commit.
