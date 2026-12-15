# DESIGN.md: XDog Trekking admin

Theme: **Airbnb + Cleartrip**. Seeded by hand from https://globalairtravels.github.io/cabs-website/ (repo https://github.com/globalairtravels/cabs-website, `src/app/globals.css`). Regenerate/refresh with the Dembrandt extractor and merge, keeping the tokens below as the baseline:

```bash
npx dembrandt https://globalairtravels.github.io/cabs-website/ --design-md
```

Layer 3 in the design stack (after the Anthropic frontend-design skill and the Vercel web-design and React skills). Avinash's override rules in `.cursor/rules/design-theme.mdc` come last and win on conflict. Dembrandt output is a draft: trim anything not in this file.

**Admin variant.** Same tokens as the website, applied as a denser internal tool: see "Admin density" at the bottom. The density values are proposed adjustments, not values observed in the reference.

Source of the look: Cleartrip (named in the reference CSS comments) gives the white sticky header, outlined pill Login, product-switcher pills, segmented bordered search row with uppercase mini-labels, orange full-width CTA and search-result cards. Airbnb (inferred, not labelled in the reference code) gives the 16px soft-shadow cards, pill chips, big circular imagery with a double ring and image-led category pills.

Colour values are Global Air Travels' brand from the reference. They are the seed for XDog until XDog's own accent colours are chosen; keep the token names so only the values change.

## Colors

| Token | Value | Use |
|---|---|---|
| `--primary-orange` | `#F26B1F` | primary CTA, highlights, selected state, hover accents |
| `--primary-orange-hover` | `#D3540F` | CTA hover |
| `--primary-navy` | `#0B3D91` | active states, focus border, header accents, links |
| `--primary-navy-dark` | `#072A66` | navy hover/pressed |
| `--primary-navy-light` | `#F0F4FA` | focus ring fill, hover tint |
| `--bg-main` | `#F4F6F9` | page/section background (body itself is white) |
| `--bg-card` | `#FFFFFF` | cards, header, inputs, modals |
| `--text-dark` | `#1A1A1A` | headings, values |
| `--text-gray` | `#4D4D4D` | body, labels, nav |
| `--text-muted` | `#999999` | placeholders |
| `--border-color` | `#E2E8F0` | default 1px borders |
| `--border-focus` | `#0B3D91` | focused input border |
| hover border | `#CBD5E1` | hover on cards, inputs, pills |
| `--success-green` / light | `#22A06B` / `#EAF6F0` | success |
| `--error-red` / light | `#E63946` / `#FDF2F4` | errors |
| selected card fill | `#FFFAF7` | selected result card (with orange border) |
| selected chip fill | `#FFF7ED` | active round filter button |
| promo gradient | `#FF6B35` to `#FF4F00` (135deg) | promo/ad card only |

## Typography

- Font: system stack only, no web font: `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`. Body line-height 1.5, antialiased.
- Sizes (rem): 0.65, 0.7, 0.75, 0.78, 0.8, 0.82, 0.85, 0.9, 0.95, 1, 1.05, 1.25, 1.35, 1.5. Most UI text is 0.75 to 1.05. Page titles 1.25 to 1.5. Logo text 1.25.
- Weights: 600 (nav, chips, values), 700 (buttons, labels, titles), 800 (logo, seat filter), 400 (placeholders).
- Mini-label: 0.75rem, 700, uppercase, letter-spacing 0.5px, colour `--text-gray`.
- Input value: 1rem, 600, `--text-dark`; placeholder 400, `--text-muted`.
- Primary button text: 700; search CTA 1.05rem; standard button 0.95rem.

## Shape (border radius)

4px (`--border-radius-sm`: buttons, small controls), 6px (compact buttons), 8px (`--border-radius`: inputs, result cards, modals), 16px (`--border-radius-lg`: main cards), 50px (pills, chips, Login), 50% (circles: images, swap button, round filters).

## Elevation

- Card: `0 4px 16px rgba(0,0,0,0.06)`
- Small: `0 1px 2px rgba(0,0,0,0.05)` (result cards on hover/selected, pills)
- Active pill: `0 4px 12px rgba(11,61,145,0.12)` with 1px lift
- Modal: `0 8px 30px rgba(0,0,0,0.15)` over `rgba(0,0,0,0.55)` backdrop with 2px blur
- Focus ring: `0 0 0 3px #F0F4FA` plus navy border
- Image double ring: `0 0 0 2px #fff, 0 0 0 3px #CBD5E1`
- Note: the reference uses `--shadow-md` on the floating button without defining it. Define it here before use.

## Layout and spacing

- Content max-width 1100px, centred, side padding 1rem (header 0.75rem 1.5rem). Narrow forms 440 to 640px.
- Gaps and padding on a 0.25rem step: 0.5, 0.75, 1, 1.25, 1.5rem; card padding 1.5rem (1rem for result cards).
- Breakpoints: mobile first; min-width 480px (row layouts), 768px (two columns and desktop nav); max-width 767px and 479px for mobile-only tweaks.
- Touch targets: 48px for the main CTA, 32 to 34px for compact controls.

## Components

- **Header:** white, sticky, 1px bottom border, z-index 100; logo left, text nav (0.85rem/600, grey, orange on hover) and a Login pill right; mobile shows a call icon and a menu button that opens a slide-in drawer.
- **Pill (Login/ghost):** transparent, 1.5px `--text-dark` border, 50px radius, 0.825rem/700, min-height 32px; hover navy border, navy text, `--primary-navy-light` fill.
- **Product switcher:** centred row of 50px-radius pills with a 60px circular image icon, 1px border; active = navy text and border, navy-tinted shadow, 1px lift.
- **Search / booking bar:** one 1px bordered 8px-radius box, columns split by 1px dividers (stacked on mobile, side by side from 480px); each column = uppercase mini-label above a 1rem/600 field; hover border `#CBD5E1`, focus-within navy border plus focus ring; overlapping 32px circular swap button centred on the divider.
- **Chips and filters:** 50px radius, 1px border, 0.35rem 0.85rem padding, 0.75rem/600 grey text; round 34px filter buttons turn orange-bordered with `#FFF7ED` fill when active.
- **Buttons:** primary = orange fill, white 700 text, 8px radius (4px for inline), hover `#D3540F`, active `scale(0.98)`; search CTA 48px high, full width on mobile; secondary = transparent, 1.5px `--border-color` border, dark 600 text, hover `--bg-main` fill.
- **Result cards:** 1px border, 8px radius, 1rem padding, white; hover lifts 1px with small shadow and `#CBD5E1` border; selected = orange border and `#FFFAF7` fill.
- **Main cards:** white, 1px border, 16px radius, 1.5rem padding, card shadow.
- **Imagery:** product images as large circles with the double ring (WebP), consistent crop; icons are small SVGs.
- **Modal:** white, 8px radius, 92% wide up to 440px, 1.5rem padding, modal shadow, slide-down 0.25s.
- **Toggle, radio, stepper and form fields:** 1px `--border-color` borders, 8px radius, navy focus.
- **Footer:** multi-column, contact and address blocks; floating round action button bottom-right (52px, 56px from 480px).

## Motion

0.15s ease for hover and colour; press feedback `transform: scale(0.97 to 0.98)`; step/page content fades up with `fadeIn 0.25s cubic-bezier(0.4,0,0.2,1)` (10px rise); dropdowns and modals slide 8px. Respect `prefers-reduced-motion`.

## Do

- Use the token names above; never hardcode colours, radii or shadows in components.
- Keep one orange CTA per view; navy is for state and focus, not for CTAs.
- Keep cards light: 1px border plus the soft shadow, no heavy drop shadows or gradients (gradient only on promo cards).
- Mobile first; check 360px width.

## Don't

- Don't add web fonts without updating this file.
- Don't introduce a second accent colour.
- Don't use sharp-cornered or square-cropped product images.

## Admin density (proposed adjustments, not observed in the reference)

The admin is an internal operator tool, so it keeps the same colours, fonts, radii, focus ring and button styles but is denser:

- Base text 0.85rem; table cell 0.8rem; mini-labels stay 0.75rem uppercase.
- Control height 32 to 36px (the website's 48px CTA is not used); page padding 1rem; gap 0.5 to 0.75rem.
- Tables and lists preferred over image cards; sticky table header; row hover `--bg-main`; 1px row dividers `--border-color`.
- Use 8px radius for panels instead of 16px; keep pills for status badges and filters.
- Status colours reuse success/error tokens; orange stays for the primary action only.
- Desktop first (operators work on laptops) but must remain usable at 768px.
