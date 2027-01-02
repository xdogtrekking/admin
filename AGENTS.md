# AGENTS.md — xdogtrekking/admin

Guidance for AI agents in `xdogtrekking/admin` (Next.js App Router static export for `admin.xdogtrekking.com`).
Planning docs live in private `xdogtrekking/docs` (`plan.md`, `BUILD_CHECKLIST.md`). Read the relevant section before building.

## Commands
- `npm install`
- `npm run dev` (`http://localhost:3000`)
- `npm run lint && npm run build`

## Architecture & Stack
- **Data & Auth:** Firestore + Firebase Auth (phone OTP, +91). Client config inlined in `src/lib/firebase.ts` (admin web app, not env vars, not website IDs).
- **Rules & CI:** Canonical rules live in `xdogtrekking/docs/firebase/` (never edit here; console is never source of truth). On push to `main`, `.github/workflows/deploy.yml` deploys those rules once with `FIREBASE_SERVICE_ACCOUNT`, then publishes GitHub Pages. See `FIREBASE_SETUP.md`.
- **Search:** Browser-side `catalog.json` filtered with MiniSearch.
- **Order statuses:** `requested` (online create), `pending` (offline create), `confirmed`, `delivered`, `returned`, `completed`, `cancelled`. Terminals are only `completed` and `cancelled`. Cancel from `requested`, `pending`, or `confirmed`. Requested or pending cancel writes no refund and omits audit `refundType` and `refundAmount`. Confirmed cancel, online and offline, and completed deposit refund are none, partial, or full. Booking omits live `refund` when none. That audit stores `refundType`; `refundAmount` only when partial or full. Popup shows type first and reveals amount only for partial or full. Online confirmed cancel may automate via `refundBooking` when not none.
- Do not add other backends/databases; check `docs/plan.md` ("Agreed decisions") first.

## Design (docs is strictly authoritative)
All design decisions, tokens, typography, spacing, breakpoints, responsiveness, and admin density live **only** in `xdogtrekking/docs/design/` (pinned at commit `5ba277079a9dfc67a746a58c08a374d9f652c2e7`):
- `design/DESIGN.md` — tokens, responsiveness, admin density, **Extraction-first** rule (values must cite `design/dembrandt/` or be marked `UNVERIFIED, proposed, pending Avinash's confirmation`).
- `design/common.css` — fetched at build/dev (`npm run fetch:common-css`, pin in `scripts/docs-design-pin.mjs`) into gitignored `src/styles/xdog-common.css`, imported by `src/app/globals.css`. Do not commit stale copies or redefine `:root` tokens locally.
- `design/style.md` — component construction notes (update there in the same change as component improvements) and loading/shimmer pattern.

**Load order:**
1. `.cursor/skills/frontend-design/`
2. `.cursor/skills/web-design-guidelines/` & `.cursor/skills/react-best-practices/`
3. `xdogtrekking/docs/design/DESIGN.md` (canonical source of truth)
4. `.cursor/rules/design-theme.mdc` (pointer only, no overrides)

Interpret verbal design terms literally (e.g., "square" = 1:1 aspect ratio, not 0 radius). Flag design gaps for `docs` rather than deciding locally.

## Conventions
- **Feature modules (mandatory, no approval needed):** Organize new components/code by feature or domain; keep shared utils separate and exports clean.
- **No hardcoding:** Read prices, contact details, and catalog data from config or Firestore.
- **Brand mark:** The header and invoice use the colour XD mark (`BrandMark` / `xdLogo`): Glacier Teal ring and dots, Deep Slate monogram. Favicon and Apple touch icons are that colour mark only, circular with a transparent square (`npm run icons`).
- **No loading sentences:** Render chrome immediately; show a shimmer in the slot while data loads.
- **Dashboard board:** Requested, Deliveries, Pickups (Returns for a rider), and Incomplete are booking tables with the same columns and column spacing as `/bookings/`: ID, Customer, Handover, Status, Delivery, Pickup, Days, Total. Handover is Home delivery or Store Pickup. From 744px those tables keep that spacing and scroll horizontally instead of tightening fields.
- **Analytics:** `/analytics` first row is collection counts (Products, Customers, Bookings, Categories, Tags, Collections, Combos) as one sideways-scrolling circle row, same pattern as website categories. Keep the current circle size so Collections stays one line and 4-digit counts fit. No Bookings this month. Month metrics are five equal cards: Bookings, Total Revenue, Avg Bookings, Proj Bookings, Proj Revenue. From 744px the five cards fill the row. Below 744px each card is one line. Displayed values are whole numbers. No Booked revenue card. Below 744px the Daily Revenue bars keep a 16px day column and scroll sideways; the value axis stays put.
- **Trailing-slash routes:** `/dashboard`, `/customers`, `/customers/<id>`, `/roles`, `/roles/<id>`, `/bookings/`, `/bookings/new/`, `/bookings/<id>/`, `/bookings/<id>/audits/`, `/products/`, `/categories/`, `/tags/`, `/combos/`, `/collections/`.
- **Booking WhatsApp:** The desk FAB opens the customer's WhatsApp with a draft from `bookingWhatsAppText` (`status` + `offer` buy/rent). Requested: confirm after product details and dates. Pending: photos attached, pay, send screenshot to confirm. Cancelled: add `Refund: ₹…` only when `booking.refund.amount` is set. Buy copy uses the word buy, not purchase. After one empty line, the customer storefront booking URL (`/bookings/detail/?id=`). Staff still taps send.
- **Offline bookings:** `/bookings/` lists records. Desk Breakdown & Total shows the website Delivery & Pickup line when `handover` is `home_delivery` and stored `km` is present: `Delivery {km} km × 15₹/km · Pickup {km} km × 15₹/km = ₹{delivery+pickup}` (buy omits Pickup). Admin does not call `quoteDelivery`. List Handover is the method only (Home Delivery or Store Pickup), not `offer`, because Buy Bookings and Rent Bookings are separate tables. List Status uses the same coloured pill as the desk (warning requested/pending, success confirmed/completed, info delivered/returned, danger cancelled) and does not show a status icon. `/bookings/new/` creates `pending` (no payment) and writes one `pending` audit. Create chooses `offer` `buy` or `rent`. Buy stores handover and `deliveryDate`, `totalPrices` `{amount, delivery, sale}`, and line `offer: "buy"`; it omits pickupDate, days, pickup, dayPrices, security, and returned. Buy status is requested→pending→confirmed→delivered→completed. Rent writes `offer: "rent"` and keeps pickupDate, days, and rent totals. `/bookings/<id>/` is the desk for that booking. `/bookings/<id>/audits/` lists that booking’s audits, latest first. Every status change writes one new audit whose `eventType` is the new status. Repeats are new documents. `others` stays for pickup, inquiry photos, and offline evidence. Pending offline: staff may attach assets and notes (`eventType` `others`, `assets[]` `{ type: "photo", url }` at `bookings/{id}/audits/{auditId}/`), then Confirm writes one `payment` covering `totalPrices.amount` and a `confirmed` audit. Staff may cancel `pending` directly (no refund, no documents) or `confirmed` with optional notes, assets, and refund document. After confirm, staff generate `bookings/{id}/invoice.pdf` from the live customer: billing name, phone, alternate phone, email, address, Google Maps URL, and a QR of that pin. Do not invent GSTIN. Overlap is ops-checked, not blocked. Pass `source` through from create; do not write the customer profile.
- **Roles & guards:** `syncRoleClaim` copies `customers.role` (`user`, `ops`, `editor`, `admin`, `rider`) onto the token at sign-in. The customer and roles detail menus assign only `user`, `ops`, `editor`, and `rider`. `admin` stays a stored role and is set only by changing the customer record directly. Custom menus/calendars only (no native `<select>` or `<input type="date">`). Confirm `enabled`/role changes in a modal. Live listener signs out the phone if `enabled` becomes `false` or the doc is deleted.
- *(For detailed screen-by-screen UX specs, check `xdogtrekking/docs/plan.md`.)*
