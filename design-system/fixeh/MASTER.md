# Fixeh Design System

> Single visual and interaction contract for Fixeh. Keep player discovery, club operations, and admin operations distinct in information architecture while sharing the same brand system.

## Product and experience direction

Fixeh is a Persian, RTL-first padel discovery, booking, and club-operations product.

- **Player experience — Playtomic reference:** sports-first discovery, court and club comparison, clear availability, and a short booking path. Avoid turning the homepage into a generic SaaS dashboard.
- **Club workspace — CourtReserve reference:** operational scheduling, court availability, bookings, closures, and practical staff workflows. The weekly schedule and exception calendar are first-class features.
- **Admin workspace — Mindbody reference:** a business operations console with clear information density, structured tables, user and club management, and payment oversight.
- **Shared visual identity — Editorial:** warm paper-like surfaces, deep forest-green brand accents, strong but restrained typography, photography with room to breathe, concise labels, and calm spacing.

These are references for product behavior and visual language, not templates to copy literally.

## Semantic color system

Use `app/tokens.css` as the sole source of truth. Do not define competing accent palettes in page components.

| Role | Light | Dark | Usage |
|---|---|---|---|
| Page background | `#F5F1E8` | `#151E19` | Main canvas |
| Surface | `#FFFEFA` | `#1D2922` | Cards, forms, panels |
| Raised surface | `#FFFEFA` | `#26342B` | Menus and elevated content |
| Primary text | `#1D2A23` | `#F3F0E7` | Headings and body |
| Secondary text | `#526158` | `#C0C9BE` | Supporting copy |
| Muted text | `#748077` | `#96A298` | Metadata and helper text |
| Brand action | `#315B43` | `#A7BBA9` | Primary actions and selected state |
| On brand action | `#FFFFFF` | `#1D2922` | Button text |
| Borders | `rgba(28,43,35,.11)` | `rgba(237,241,232,.11)` | Quiet boundaries |

No neon, chartreuse, glow, decorative gradients, or excessive glass effects. Accent color communicates action or state, not decoration.

## Typography and RTL

- Use the locally bundled **Vazirmatn** family for Persian and Latin labels.
- Root direction stays `rtl`; use logical CSS properties rather than left/right assumptions.
- Use a deliberate editorial type scale: clear page titles, compact operational labels, and comfortable body copy.
- Use Persian numerals for user-facing counts, dates, and prices where the existing format helpers support them. Keep machine/API values in their expected formats.

## Product architecture and navigation

### Player

- Discovery begins with court/club search, city, and date.
- Listing cards prioritize the real club/court image, name, location, rating, availability, and price.
- The booking flow exposes the selected date, selected court, available sessions, price, and next action without hiding state.
- Empty, loading, and unavailable states must be explicit and actionable.

### Club workspace

- Navigation is grouped by daily operations, club management, sales/events, and account settings.
- **Schedule** is a distinct workflow: weekly opening hours, date-specific closures or special hours, generated availability, and actual bookings are different concepts.
- Owners configure a weekly template and date exceptions. The system calculates bookable sessions from those rules together with court-level overrides, blocks, and reservations; owners should not manually create every session.
- Booking management is a separate operational view. It must not be used as a substitute for configuring opening hours.

### Admin workspace

- Keep global administration separate from player and club-owner navigation.
- Prefer structured operational pages, clear status labels, filters, and readable tables over decorative cards.
- Financial and identity-sensitive actions must have explicit status and confirmation feedback.

## Calendar and time contract

- All user-facing date pickers use the Jalali calendar, Persian month/day labels, Persian digits, and Saturday-first week layout.
- API date-only values remain Gregorian `YYYY-MM-DD`; API timestamps remain the backend's expected UTC representation. Convert only at the UI boundary.
- Show dates consistently across booking, schedule, tournament, coach, and admin workflows.
- Time selection may use the browser's native time control, but date selection must not fall back to the browser's native Gregorian date picker.

## Interaction and accessibility

- Every action has observable loading, success, and error states.
- Use semantic buttons for actions and links for navigation. Preserve keyboard focus indicators.
- Inputs have persistent visible labels and practical touch targets (normally 44px or larger).
- Keep motion restrained. No decorative animation loops, hover transforms, or attention-seeking effects. Respect `prefers-reduced-motion`.
- Maintain readable contrast in light and dark themes; never use color alone to communicate availability or status.

## Anti-patterns

- Do not use the same sidebar/card/dashboard pattern for every audience.
- Do not mix weekly opening hours, bookable sessions, court blocks, and actual bookings into one ambiguous concept.
- Do not store Jalali display strings as backend dates.
- Do not add made-up ratings, prices, hours, counts, or availability.
- Do not introduce a second palette, neon accents, excessive shadows, or motion for decoration.

## Reference products

- Playtomic: https://playtomic.com/
- CourtReserve: https://courtreserve.com/
- Mindbody: https://www.mindbodyonline.com/
- Linear: https://linear.app/
- Stripe: https://stripe.com/
- Cal.com: https://cal.com/

## Homepage — Figma monochrome source of truth

The homepage uses the exact obsidian/white Figma tokens below (defined in `app/tokens.css` for `:root`, `html[data-theme="dark"]`, and `html[data-theme="light"]`, and scoped to `.fxh`). Zero fluorescent green, zero neon glow, zero heavy shadows. `--fxh-label` is the 4.5:1-verified muted-text companion to `--text-muted` (`#8E94A1` dark = 5.9:1 on `--bg-surface`; `#626873` light = 5.6:1 on white).

| Token | Dark (default) | Light | Usage |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#0B0C0E` | `#F3F4F6` | Page background |
| `--bg-header` | `#121417` | `#FFFFFF` | Sticky header |
| `--bg-footer` | `#111316` | `#F9FAFB` | Footer band |
| `--bg-surface` | `#15171B` | `#FFFFFF` | Search console and cards |
| `--bg-surface-elevated` | `#1E2127` | `#EAECEF` | Active pill, chips, secondary CTAs, icon buttons |
| `--bg-surface-hover` | `#272B33` | `#DFE3E8` | Hover for chips and secondary controls |
| `--bg-visual-frame` | `#1F2228` | `#E3E5E9` | Inner frame behind the court schematic |
| `--border-subtle` | `rgba(255,255,255,.08)` | `rgba(17,19,21,.08)` | Hairline card/header/footer/tab dividers |
| `--border-strong` | `rgba(255,255,255,.16)` | `rgba(17,19,21,.16)` | Hover border, open player slot, active input |
| `--text-primary` | `#F8F9FA` | `#0F1114` | Headings, titles, prices, active tabs |
| `--text-secondary` | `#A1A6B0` | `#5E6470` | Subtitles, amenities, ratings, footer links |
| `--text-muted` | `#6E7480` | `#8C929E` | Inactive dots and decorative marks (non-text) |
| `--accent-primary` | `#FFFFFF` | `#0F1114` | Solid monochrome CTAs, avatars, active indicators |
| `--accent-primary-hover` | `#E6E8EC` | `#242830` | Hover for primary CTAs |
| `--accent-on-primary` | `#0D0E10` | `#FFFFFF` | Text/icon on primary fill |
| `--court-line-stroke` | `rgba(255,255,255,.28)` | `rgba(15,17,20,.30)` | Court schematic strokes |
| `--focus-ring` | `rgba(255,255,255,.55)` | `rgba(15,17,20,.45)` | 2px keyboard focus ring, offset 2px |

Homepage architecture: `components/home/fixeh-home.tsx` owns filter state and data adaptation; `fixeh-home-header.tsx` owns nav/drawer/popovers; `fixeh-home-search.tsx` owns the search console; `fixeh-home-sections.tsx` owns the RTL carousels and `CourtSchematicSvg`; `fixeh-home-footer.tsx` is static; `fixeh-home-data.ts` maps backend `HomeData`, `Sport[]`, and `City[]` DTOs into view models. `AppShell` bypasses its legacy chrome on `/` so the homepage header/footer keep equal 1240px edges.
