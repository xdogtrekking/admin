# AGENTS.md

Guidance for AI coding agents working in the XDog Trekking **admin** repo (`xdogtrekking/admin`). Planning docs live in `xdogtrekking/docs` (`plan.md`, `BUILD_CHECKLIST.md`). Read the relevant plan section before building a feature.

## Project facts (from docs/plan.md)

- Data in Firestore; sign-in with Firebase Auth (phone OTP); hosted on GitHub Pages. The website and admin are separate repos.
- Product search is a browser-side `catalog.json` filtered with MiniSearch.
- Order statuses: confirmed, delivered, returned, cancelled, refunded.
- Do not add other backends or databases. Check `docs/plan.md` "Agreed decisions" before proposing a stack change.

## Design system: load order

Load these in this exact sequence. When two layers conflict, the later one wins.

1. Anthropic `frontend-design` skill at `.cursor/skills/frontend-design/`.
2. Vercel web design guidelines at `.cursor/skills/web-design-guidelines/` and React best practices at `.cursor/skills/react-best-practices/`.
3. `DESIGN.md` at the repo root — **single source of truth** for tokens, typography, spacing, radius, shadow and motion (Airbnb-style; provisional Airbnb palette until XDog brand colours are chosen). Raw Dembrandt drafts under `design/dembrandt/` are reference only; refresh with `npx dembrandt https://www.airbnb.com --design-md --save-output` and trim — never overwrite root `DESIGN.md` with raw output. Dembrandt MCP is wired in `.mcp.json` (`npx -y dembrandt mcp`).
4. `.cursor/rules/design-theme.mdc`: Avinash's custom rules, loaded last as the final override.

## Visual theme: Airbnb

The admin uses the **same** tokens as the website (see `DESIGN.md`), as a denser internal tool: pill search, rounded photo-first cards with soft shadows, pill chips/filters; admin tightens spacing and prefers tables over cards.

- All colours, radii, shadows, type sizes, spacing and motion come from `DESIGN.md`. Define them once as CSS variables (`:root`) and reuse them; never hardcode values in components.
- Accent colours in `DESIGN.md` are **provisional** (from Airbnb extraction). Replace when XDog's palette is chosen; do not invent other stand-in accents.
- System font stack only unless a brand font is picked (do not load Airbnb Cereal VF).
- Mobile first for storefront patterns. Admin is desktop first but must work at 768px.

## Conventions

- Do not hardcode prices, contact details or catalog data in pages; read them from config or Firestore.
- Keep DESIGN.md and `.cursor/rules/design-theme.mdc` in sync when the theme changes; update `docs/plan.md` too. Website and admin should keep matching token values.
