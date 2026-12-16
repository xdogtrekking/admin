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
3. `DESIGN.md` at the repo root (Dembrandt format, Airbnb-style theme). Draft Dembrandt extraction output under `design/dembrandt/` is a reference only; root `DESIGN.md` remains the source of truth. Generate a fresh draft with `npx dembrandt https://www.airbnb.com --design-md` and trim it — do not overwrite root `DESIGN.md` with raw output. Dembrandt MCP is wired in `.mcp.json` (`npx -y dembrandt mcp`) for live refreshes.
4. `.cursor/rules/design-theme.mdc`: Avinash's custom rules, loaded last as the final override.

## Visual theme: Airbnb

The admin uses the same Airbnb-style theme and tokens as the website, as a denser internal tool (see "Admin density" in DESIGN.md): pill search, rounded photo-first cards with soft shadows, pill chips/filters, generous whitespace on the storefront.

- All colours, radii, shadows, type sizes and spacing come from `DESIGN.md`. Define them once as CSS variables (`:root`) and reuse them; never hardcode values in components.
- Brand accent and focus colours are **TBD** in `DESIGN.md` until XDog's palette is chosen; use neutrals for chrome in the meantime.
- System font stack only unless a brand font is picked.
- Mobile first for storefront patterns. Admin is desktop first but must work at 768px: smaller type, tighter spacing, tables over cards.

## Conventions

- Do not hardcode prices, contact details or catalog data in pages; read them from config or Firestore.
- Keep DESIGN.md and `.cursor/rules/design-theme.mdc` in sync when the theme changes; update `docs/plan.md` too.
