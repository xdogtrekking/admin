# DESIGN.md: XDog Trekking admin

Theme: **Airbnb-style**, with tokens seeded from a Dembrandt extraction of https://www.airbnb.com (dembrandt **v0.48.0**, 16 Dec 2026). Root `DESIGN.md` is the single source of truth. Raw drafts live under `design/dembrandt/` and must be trimmed before merge — never paste raw Dembrandt output over this file.

```bash
npx dembrandt https://www.airbnb.com --design-md --save-output
```

**Provisional palette.** XDog's own brand colours are still undecided. Until then, the Airbnb-derived accent and neutrals below are the working palette, marked **provisional**. Replace accent values when XDog's brand is chosen; keep token names. Do not invent unrelated stand-in accents.

Layer 3 in the design stack (after the Anthropic frontend-design skill and the Vercel web-design and React skills). Avinash's override rules in `.cursor/rules/design-theme.mdc` come last and win on conflict.

**Admin variant.** Same tokens as the website (matching typography, spacing, radius, shadow and motion). Admin is denser: see "Admin density" at the bottom.

## Colors (provisional — from Airbnb extraction)

| Token | Value | Use |
|---|---|---|
| `--color-accent` | `#FF385C` *(provisional)* | primary CTA, highlights, selected state (`--palette-bg-primary-core` / Rausch) |
| `--color-accent-hover` | `#DA1249` *(provisional)* | CTA hover / pressed (`--palette-bg-tertiary-core`) |
| `--color-accent-muted` | `#FFF5F6` *(provisional)* | selected chip/card tint (`--palette-rausch100`) |
| `--color-focus` | `#222222` *(provisional)* | focus border / active chrome (`--palette-border-focus`) |
| `--color-focus-muted` | `#F7F7F7` *(provisional)* | focus ring fill / light hover |
| `--bg-main` | `#F7F7F7` | page/section background (`--palette-grey100`) |
| `--bg-card` | `#FFFFFF` | cards, header, inputs, modals |
| `--text-dark` | `#222222` | headings, values (`--palette-text-primary`) |
| `--text-gray` | `#6C6C6C` | body, labels, secondary (`--palette-text-secondary` / grey700) |
| `--text-muted` | `#C1C1C1` | placeholders / disabled chrome |
| `--border-color` | `#DDDDDD` | default 1px borders (neutral chrome) |
| `--border-focus` | `#222222` | focused input border |
| hover border | `#C1C1C1` | hover on cards, inputs, pills |
| `--success-green` / light | `#008A05` / `#EAF6F0` | success (not primary brand; refine later) |
| `--error-red` / light | `#C13515` / `#FFF5F3` | errors / destructive (`--palette-red100` light) |

## Typography

- **Font for XDog:** system stack unless a brand font is picked: `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`. (Airbnb ships **Airbnb Cereal VF**; do not load that proprietary face — match sizes/weights only.)
- Observed sizes (px → rem at 16px root): 11, 12, 13, 14, 16, 20, 21, 22, 28. Most UI 14–16px (0.875–1rem). Titles 20–28px (1.25–1.75rem).
- Weights observed: 400, 500, 600, 700.
- Body line-height ~1.25–1.43; antialiased.
- Labels: 14px / 500, muted grey — not forced uppercase.
- Primary button text: 700.

## Shape (border radius)

From extraction (plus full pill):

| Token | Value | Use |
|---|---|---|
| `--radius-sm` | `4px` | small controls, badges |
| `--radius-md` | `8px` | compact buttons, tabs |
| `--radius-lg` | `12px` | menus, panels |
| `--radius-xl` | `14px` | photo/card corners (common on listing imagery) |
| `--radius-2xl` | `20px` | larger buttons / groups |
| `--radius-pill` | `9999px` | search pill, chips, Login |
| `--radius-circle` | `50%` | icon buttons, avatars |

Admin panels prefer `--radius-md` (8px); storefront cards/photos prefer `--radius-xl` (14px).

## Elevation

Observed shadows (normalized to `rgba`):

- **Card / control:** `0 0 0 1px rgba(0,0,0,0.02), 0 2px 6px rgba(0,0,0,0.04), 0 4px 8px rgba(0,0,0,0.1)`
- **Elevated / modal:** `0 0 0 1px rgba(0,0,0,0.02), 0 8px 24px rgba(0,0,0,0.1)`
- Prefer soft shadow over heavy borders on photo-first cards; thin borders OK on inputs and table chrome.

## Layout and spacing

Observed spacing scale (trimmed to a usable step; prefer these): `2, 4, 6, 8, 10, 12, 16, 24, 32` px.

- Storefront: generous whitespace; card padding ~16–24px; section gaps 24–32px+.
- Content width: centre content; key Airbnb breakpoints to respect when matching layout — **744px**, **950px**, **1128px** (plus common 480 / 768). Ignore the long raw breakpoint dump.
- Touch targets: ~48px primary CTA on storefront; denser in admin.

## Components

- **Header:** white, sticky; logo left; text nav; pill account / Login. Mobile: compact nav or drawer.
- **Pill search:** prominent pill-shaped search/filter bar, soft border or card shadow, fields inside the pill.
- **Chips and filters:** `--radius-pill`, light border or soft fill; active uses `--color-accent` / `--color-accent-muted`.
- **Buttons:** primary = `--color-accent` fill, white 700 text, hover `--color-accent-hover`; secondary = outlined/ghost with `--border-color`. One primary action per view. Press: slight scale with motion tokens below.
- **Cards:** photo-first, `--radius-xl` image/card, card shadow, title/meta below; hover elevates slightly. Rounded rectangles, not circular crops.
- **Imagery:** consistent aspect-ratio rounded photos (WebP); small SVG icons.
- **Modal / sheets:** elevated shadow, rounded (`--radius-lg`+), dimmed backdrop.
- **Forms:** soft borders, rounded inputs (`--radius-md`), focus with `--border-focus`.

## Motion

From Airbnb extraction (use these exact values for website and admin parity):

- **Durations:** `0.1s`, `0.15s`, `0.2s`, `0.25s` (most common), `0.3s`.
- **Easing:** `cubic-bezier(0.2, 0, 0, 1)` (dominant); `ease` only if needed.
- **Contexts:** links ~0.2s on color/box-shadow/transform; buttons ~0.25s on transform/box-shadow/background-color/border-color.
- Respect `prefers-reduced-motion` (disable non-essential transforms and fades).

## Do

- Use the token names above; never hardcode colours, radii, shadows or motion in components.
- Keep website and admin on the **same** token values; only density (spacing/type/control size) differs in admin.
- Keep one primary CTA per view.
- Treat accent colours as **provisional** until XDog brand colours are chosen.
- Mobile first for storefront; check ~360–375px width.

## Don't

- Don't reintroduce Cleartrip / Global Air Travels references or accents `#F26B1F` / `#0B3D91`.
- Don't invent a second brand accent on top of the provisional Airbnb palette.
- Don't load Airbnb Cereal VF; use the system stack (or a future XDog brand font).
- Don't overwrite this file with raw Dembrandt output.
- Don't use sharp-cornered product images or dense segmented search rows.

## Admin density

Same colour, type scale steps, radius, shadow and motion tokens as the website; denser layout:

- Base text ~0.85rem (≈13–14px); table cells ~0.8rem (≈12–13px).
- Tighter spacing: page padding ~16px; gaps 8–12px; control height 32–36px.
- Tables and lists preferred over image cards; sticky table headers; row hover `--bg-main`; 1px row dividers `--border-color`.
- Panels use `--radius-md` (8px); pills for status badges and filters.
- Status colours reuse success/error; accent stays for the primary action only.
- Desktop first, usable at 768px.
