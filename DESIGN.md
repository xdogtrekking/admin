# DESIGN.md: XDog Trekking admin

Theme: **Airbnb-style**. Structure and patterns follow an Airbnb-like look (pill search, rounded photo-first cards with soft shadows, pill chips/filters, generous whitespace). XDog's own brand colours and accent are **not chosen yet** — brand/accent tokens below are TBD placeholders. Neutral greys and white are fine until then.

Generate a fresh Dembrandt draft from Airbnb and trim it against this file (do not paste raw output over root `DESIGN.md`):

```bash
npx dembrandt https://www.airbnb.com --design-md
```

Save trimmed drafts under `design/dembrandt/`. Root `DESIGN.md` remains the source of truth.

Layer 3 in the design stack (after the Anthropic frontend-design skill and the Vercel web-design and React skills). Avinash's override rules in `.cursor/rules/design-theme.mdc` come last and win on conflict. Dembrandt output is a draft: trim anything not in this file.

**Admin variant.** Same tokens as the website, applied as a denser internal tool: see "Admin density" at the bottom.

## Colors

Brand accent and focus colours are TBD. Keep the token names; fill in values when XDog's palette is chosen. Until then, use neutrals for surfaces and text.

| Token | Value | Use |
|---|---|---|
| `--color-accent` | **TBD** | primary CTA, highlights, selected state, hover accents |
| `--color-accent-hover` | **TBD** | CTA hover |
| `--color-focus` | **TBD** | active states, focus border, links |
| `--color-focus-muted` | **TBD** | focus ring fill, light hover tint |
| `--bg-main` | `#F7F7F7` | page/section background (body itself is white) |
| `--bg-card` | `#FFFFFF` | cards, header, inputs, modals |
| `--text-dark` | `#222222` | headings, values |
| `--text-gray` | `#6A6A6A` | body, labels, nav |
| `--text-muted` | `#B0B0B0` | placeholders |
| `--border-color` | `#DDDDDD` | default 1px borders |
| `--border-focus` | **TBD** (use `--color-focus` once set) | focused input border |
| hover border | `#C0C0C0` | hover on cards, inputs, pills |
| `--success-green` / light | `#008A05` / `#EAF6F0` | success (placeholder; refine with brand) |
| `--error-red` / light | `#C13515` / `#FDF2F4` | errors (placeholder; refine with brand) |
| selected card / chip fill | **TBD** (light tint of `--color-accent`) | selected cards and active filters |

Do not hardcode a temporary brand accent (no stand-in orange, navy, or other chromatic CTA) until XDog's colours are decided. Components may use neutrals for chrome and reserve accent tokens for when values exist.

## Typography

- Font: system stack only unless a brand font is picked: `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`. Body line-height 1.5, antialiased.
- Sizes (rem): generous scale for the storefront; most UI text 0.875 to 1.125. Page titles 1.25 to 1.75. Logo text ~1.25.
- Weights: 400 (body), 500–600 (nav, chips, values), 700 (buttons, titles).
- Labels above fields: small, medium weight, muted grey — not necessarily uppercase.
- Input value: ~1rem, medium weight, `--text-dark`; placeholder 400, `--text-muted`.
- Primary button text: 700.

## Shape (border radius)

Soft and rounded throughout: ~8px for inputs and compact controls, ~12–16px for cards and photo frames, full pills (~999px / 50px) for search shell, chips, filters, and Login-style controls.

## Elevation

- Card: soft low-contrast shadow, e.g. `0 6px 16px rgba(0,0,0,0.08)` (tune after Dembrandt pass).
- Small / hover: lighter lift, e.g. `0 2px 8px rgba(0,0,0,0.06)`.
- Modal: deeper shadow over a dimmed backdrop.
- Focus ring: soft ring using `--color-focus-muted` once set; until then a light grey ring is acceptable.
- Prefer soft shadows over hard borders for photo-first cards; thin borders OK on inputs and table chrome.

## Layout and spacing

- Generous whitespace on the storefront: large gaps between sections, comfortable card padding (~1.5rem+).
- Content max-width roughly 1120–1280px, centred, with side padding.
- Breakpoints: mobile first; ~744px / 950px / 1128px-style steps are fine (confirm after Dembrandt).
- Touch targets: ~48px for primary CTAs on the storefront; denser in admin (see below).

## Components

- **Header:** white/light, sticky; logo left; text nav; pill Login / account control. Mobile: compact nav or drawer.
- **Pill search:** prominent pill-shaped search / filter bar (Airbnb-style), soft border or light shadow, generous height; fields inside the pill rather than a sharp segmented box.
- **Chips and filters:** pill-shaped, light border or soft fill; active state uses accent (when set) or a clear selected treatment.
- **Buttons:** primary = accent fill (TBD) with high-contrast text; secondary = outlined or ghost. One primary action per view.
- **Cards:** rounded, photo-first (large rounded image on top or full-bleed in the card), soft shadow, title and meta below; hover lifts slightly. Prefer rectangular rounded photos over circular crops.
- **Imagery:** product / listing photos as rounded rectangles with consistent aspect ratio (WebP); icons are small SVGs.
- **Modal / sheets:** rounded, soft shadow, clear dismiss; respect reduced motion.
- **Forms:** soft borders, rounded inputs, clear focus using `--color-focus` when set.

## Motion

Short, ease-based transitions on hover and colour (~0.15–0.2s); light press scale on buttons; calm fades for content. Respect `prefers-reduced-motion`.

## Do

- Use the token names above; never hardcode colours, radii or shadows in components.
- Keep one primary CTA per view; use accent only for that role once chosen.
- Keep cards light: soft shadow and rounded photos, no heavy gradients or neon.
- Mobile first for the storefront; check ~360px width.
- System font stack until a brand font is picked.

## Don't

- Don't invent a temporary brand accent colour; leave accent tokens as TBD.
- Don't introduce a second accent colour once the primary is chosen.
- Don't use sharp-cornered product images or dense, heavily bordered segmented search rows.
- Don't add decorative web fonts without updating this file.

## Admin density (proposed adjustments)

The admin is an internal operator tool: same colour tokens, fonts and focus language, but denser:

- Smaller type: base ~0.85rem; table cells ~0.8rem.
- Tighter spacing: page padding ~1rem; gaps 0.5–0.75rem; control height 32–36px.
- Tables and lists preferred over image cards; sticky table headers; row hover `--bg-main`; 1px row dividers `--border-color`.
- Use ~8px radius for panels; keep pills for status badges and filters.
- Status colours reuse success/error tokens; accent (when set) stays for the primary action only.
- Desktop first (operators work on laptops) but must remain usable at 768px.
