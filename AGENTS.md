# AGENTS.md

Guidance for AI coding agents working in the XDog Trekking **admin** repo (`xdogtrekking/admin`). Planning docs live in `xdogtrekking/docs` (`plan.md`, `BUILD_CHECKLIST.md`). Read the relevant plan section before building a feature.

## Project facts (from docs/plan.md)

- Data in Firestore; sign-in with Firebase Auth (phone OTP); hosted on GitHub Pages. The website and admin are separate repos.
- Product search is a browser-side `catalog.json` filtered with MiniSearch.
- Order statuses: confirmed, delivered, returned, cancelled, refunded.
- Do not add other backends or databases. Check `docs/plan.md` "Agreed decisions" before proposing a stack change.

## Design: docs is strictly authoritative

**Docs is strictly authoritative.** Canonical design lives only in private `xdogtrekking/docs` → [`design/`](https://github.com/xdogtrekking/docs/tree/5ba277079a9dfc67a746a58c08a374d9f652c2e7/design) (docs commit `5ba277079a9dfc67a746a58c08a374d9f652c2e7`):

- [`design/DESIGN.md`](https://github.com/xdogtrekking/docs/blob/5ba277079a9dfc67a746a58c08a374d9f652c2e7/design/DESIGN.md) — tokens, style, **Responsiveness**, Admin density, **Extraction-first — ABSOLUTE, ZERO TOLERANCE** (admin density is defined in docs, not here)
- [`design/common.css`](https://github.com/xdogtrekking/docs/blob/5ba277079a9dfc67a746a58c08a374d9f652c2e7/design/common.css) — shared CSS tokens + base styles (build-time fetch; see `design/README.md`)
- `design/dembrandt/` — raw Dembrandt drafts (DTCG + raw JSON); every design value must cite extraction or be marked UNVERIFIED

This repo’s root `DESIGN.md`, `design/dembrandt/README.md`, and `.cursor/rules/design-theme.mdc` are **pointers only**. The admin app **fetches** `design/common.css` at build/dev (`npm run fetch:common-css`, pin in `scripts/docs-design-pin.mjs`) into gitignored `src/styles/xdog-common.css` and imports it from `src/app/globals.css`. Do not commit a stale copy or redefine common `:root` tokens locally.

**Hard rule.** This repo makes NO local design decisions. Every design decision (colours, tokens, typography, spacing, radius, shadows, motion, breakpoints, responsiveness rules and component styling conventions) lives only in xdogtrekking/docs → design/. This repo may only reference and consume those decisions; it never authors or overrides them. Follow docs’ **Extraction-first — ABSOLUTE, ZERO TOLERANCE**: every value must be backed by extraction or marked `UNVERIFIED, proposed, pending Avinash's confirmation`. **UNVERIFIED values must not be treated as decided.** If you hit a design gap or ambiguity, flag it and propose an addition to the docs canonical files instead of deciding locally. Component construction notes live in docs `design/style.md`; update that file in the same change as any component improvement. Interpret verbal design instructions literally (e.g. “square” means 1:1 aspect ratio, not 0 radius).

Any token or responsiveness change is made in **docs first**, then applied here. **This repo must stay in sync with docs on every commit.** Do not paste raw Dembrandt output here; re-run Dembrandt from the docs repo.

## Design system: load order

Load these in this exact sequence. When two layers conflict, the later one wins — but **docs remains strictly authoritative** for all design tokens and rules; later layers here are pointers/consumers only, never local design authors.

1. Anthropic `frontend-design` skill at `.cursor/skills/frontend-design/`.
2. Vercel web design guidelines at `.cursor/skills/web-design-guidelines/` and React best practices at `.cursor/skills/react-best-practices/`.
3. **DESIGN** = `xdogtrekking/docs` → `design/DESIGN.md` (not the local pointer file’s body).
4. `.cursor/rules/design-theme.mdc` — reference-only pointer to docs; loaded last; **no local overrides**.

Dembrandt MCP remains in `.mcp.json` for editor use; write regenerations into **docs**, not this repo.

## Admin app (local)

Minimal Next.js App Router app (static export) for `admin.xdogtrekking.com`.

```bash
npm install
npm run dev                  # http://localhost:3000
npm run lint && npm run build
```

Client Firebase config: `src/lib/firebase.ts` (admin web app values inlined; not env vars; not the website appId/measurementId). Phone OTP login matches the website +91 pattern. After login, ops, editor, and admin see deliveries and pickups on `/dashboard`, with the module list beside that board. A rider sees deliveries and returns and does not see the modules. Pages render their chrome immediately. A value that is still coming from a request is a shimmer in that same slot, then the value replaces it. There is no visible loading sentence. The pattern is in docs `design/style.md` under Waiting for data, and the website should follow it. `/customers` is the walk-in list. Search and cancel search are icons beside the query field. Ten digits search that exact phone. Any other query is a prefix of the stored name, with the first letter capitalised as it is typed. Previous and Next are chevron icons at the end of the list. `/customers/<id>` is that customer's detail, with a back icon to the list. `/roles` is that same list and detail, limited to customers whose role is `ops`, `editor`, `admin`, or `rider`. A `user` does not appear. The roles list has no search and no pager, and it loads every match. `/roles/<id>` returns to the roles list. `/bookings/` lists Firestore bookings. `/bookings/new/?source=bookings` creates a pending offline booking. `/bookings/new/?source=cart&customerId=` prefills from that cart and clears it after create. Customer detail New booking uses `source=cart`. Bookings uses one host that reads the URL, the same way catalogue forms do, so a customer-page start still shows the form. The pending form is four sections: Customer, Dates, Products, and Prices & Total, with more space between those sections than between fields. Product search sits above the product list. Rental is filled from each line’s dayPrices for the chosen days, times quantity. Create pending writes that product or combo’s full dayPrices onto each line. Prices & Total shows a cart-like breakdown: days, each line’s per-day price and line total, rental, delivery, pickup, deposit, GST, and total. Dates use the storefront rental calendar. Customer search matches `/customers`: icon search, cancel search, and Phone Number or Name, and each hit shows the 36px profile photo. Product and combo search uses that same chrome, Product or Combo name, and searches both lists together. Hits and lines show the catalogue listing thumbnail. Quantity is a minus/plus stepper like the storefront cart. Delete is the trash icon, not a Remove label. Bookings, products, categories, tags, combos, collections, analytics, roles, today, and the customer list use a back icon to the dashboard. Catalogue tabs are `/products/`, `/categories/`, `/tags/`, `/combos/`, and `/collections/`, the same trailing-slash path pattern the storefront account tabs use for `/cart/` and `/orders/`. The detail shows all four ID types in one row. An uploaded file uses the selected colour and shows no open icon until that box is tapped. The tap loads the file from Firebase Storage and shows the photo or PDF page in the frame, with the open icon inside that preview. The open icon opens the file in a new tab. Types with no file stay plain and are not buttons. That read is allowed only when the ID token has custom claim `role` of `ops`, `editor`, or `admin` (docs `firebase/firestore.rules`). A rider can open the dashboard and cannot read customers. Phone OTP alone stays `user`. `syncRoleClaim` copies `customers.role` onto the token at sign-in. On a customer, the enabled switch sits at the top-right. ops, editor, and admin set `enabled` true or false, except when that customer's role is admin, where the switch is disabled and its track stays Ice Hairline, not the success colour. The role control is a custom menu and the dashboard date is a custom month grid. Neither uses the browser select or date input. The dashboard has no Today control. Clicking XD Admins reloads the dashboard and returns the board to today. Turning enabled on or off, or choosing another role, asks in a dialog first. Cancel, Escape, or the dimmed page leaves the record unchanged. A signed-in admin can set `role` to `user`, `ops`, `editor`, `admin`, or `rider` unless that customer is already `admin`. An admin customer's role is shown as text. That role reaches the token on the next sign-in. A live listener on the signed-in customer signs that phone out when `enabled` is `false`, or when that document disappears after it was seen. `enabled` false signs that phone out of the admin site and the website. That same listener supplies the signed-in name (`billingName`) and phone for the header. The bar shows a profile icon. Hover, focus, or a tap opens the name, the phone, and Sign out. While that card is open the icon is the close glyph, and tapping it again closes the card. The card closes on its own 3 seconds after it opens. The phone is not shown in the bar itself.

## Firebase (rules in docs)

Canonical Firebase as code for **`xdogtrekking-799a1`** lives in private **`xdogtrekking/docs` → `firebase/`**. This admin repo does **not** store rules. CI checks out docs with `DOCS_READ_TOKEN` and deploys with admin secret `FIREBASE_SERVICE_ACCOUNT` on every push to `main`. See [`FIREBASE_SETUP.md`](./FIREBASE_SETUP.md). Console is never the source of truth.

## Standing practice: feature modules

**Mandatory. No user approval needed.** New components, utilities, and shared code in this admin app are organized automatically into proper modules and folder structure by feature or domain. Shared utils stay separate from those feature modules. Exports stay clean. The same practice applies on the customer website.

## Conventions

- Do not hardcode prices, contact details, or catalog data in pages; read them from config or Firestore.
- Do not invent design tokens or responsiveness rules in this repo; propose them for `docs` → `design/` instead.
- Organize new components, utilities, and shared code into feature or domain modules automatically. Keep shared utils separate. Keep exports clean. Do not wait for approval.
