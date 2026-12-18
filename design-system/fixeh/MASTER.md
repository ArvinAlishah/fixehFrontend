# Fixeh Design System

> Source of truth for the Fixeh web experience. Page-specific rules live in `pages/` and override this file only where stated.

## Product and audience

Fixeh is a Persian, RTL-first padel club and court discovery and booking marketplace. The primary user task is to find a suitable court, compare clubs and available sessions, and start a reservation with as little friction as possible.

## Evidence and design direction

- Product category match: **Hyperlocal Services** from UI UX Pro Max (`products.csv`, `rtl_level=full`). Relevant concepts are local discovery, location, map/context, provider profiles, booking and reviews.
- Landing pattern match: **Marketplace / Directory** from UI UX Pro Max (`landing.csv`). Search is the primary CTA; follow it with categories/quick discovery and featured listings.
- Style match: **Minimalism & Swiss Style** from UI UX Pro Max (`styles.csv`, `rtl_level=full`). Use a clear grid, deliberate hierarchy, high contrast, minimal ornament and a restrained single primary accent.
- UX search guidance: autocomplete suggestions while typing, useful recovery when there are no results, visible filter state, and actionable feedback.
- User constraints override generic database defaults: no neon, no decorative animation or transition, retain the existing restrained forest palette, Persian RTL and current navigation shell.

## Color tokens

Preserve the current semantic tokens in `app/tokens.css`; do not introduce a second competing palette.

| Role | Light | Dark | Usage |
|---|---|---|---|
| Page background | `#F4F2EC` | `#171E19` | Main canvas |
| Surface | `#FFFFFF` | `#202923` | Panels and listing cards |
| Raised surface | `#FFFFFF` | `#29352C` | Search results and menus |
| Primary text | `#202923` | `#F4F2EC` | Headings and body |
| Secondary text | `#52635A` | `#B3BDAF` | Supporting labels |
| Muted text | `#626D64` | `#87958A` | Secondary metadata only; verify contrast |
| Brand action | `#3F5C49` | `#9BAE9C` | Primary button and selected states |
| On brand action | `#FFFFFF` | `#202923` | Button text |
| Border | `rgba(32,41,35,.10)` | `rgba(226,232,220,.12)` | Quiet boundaries |
| Status | muted success / ochre / terracotta | lighter equivalents | Status only, never decoration |

Do not use the generated Hyperlocal palette's saturated emerald/orange as component defaults. Its product match is useful; the saturation conflicts with the brand brief. Do not introduce chartreuse, glow, gradient washes, glass blur or neon.

## Typography and direction

- Use the locally bundled **Vazirmatn** family for headings and body copy. Do not load a second Latin/Arabic web font for this Persian-first interface.
- Root direction stays `rtl`; use logical CSS properties (`margin-inline`, `padding-inline`, `inset-inline`, `border-inline`) rather than left/right assumptions.
- Body copy is at least 14–16px with line-height around 1.6–1.8. Important headings use a deliberate scale and balanced wrapping.
- Numbers/prices use tabular numerals where comparison matters. Dates and prices use existing Persian format helpers.

## Layout and component language

- Main content aligns to the existing 1152px application shell; section gutters are consistent with an 8px spacing rhythm.
- Homepage is a directory, not a long marketing funnel: image-led search hero → city/quick discovery shortcuts → results heading and filters → club listings → existing services links.
- The current `hero.webp` remains the hero image. It is a full-width visual field with a strong dark overlay for readable copy; search controls form one integrated, clearly labeled search dock, not a small card pasted onto the image.
- The search dock contains a club/court query with local autocomplete, city, date and one primary search action. Search is the strongest action. Suggestions must be selectable by keyboard and pointer.
- Listing cards show a real club cover image when supplied by the API, then name, city/area, rating, availability, session times and price. When no cover exists, use a quiet branded placeholder, not a fabricated venue photograph.
- Filters are a separate, readable row below the results title. Show selected state, result count and a reset action. Empty results explain how to recover and offer useful city suggestions.
- Preserve the existing booking modal, API data contracts, authentication and route structure.
- Keep the existing compact bottom navigation and document-level scrolling.

## Motion and interaction

- **Motion is disabled for this release.** No decorative CSS animations, keyframes, entrance motion, hover transforms or transitions. Preserve the global motion-off rule.
- Every action has an observable state. Use semantic buttons for actions and links for navigation. Focus indicators must remain visible.
- Inputs have persistent visible labels, correct native types and at least 44px interactive height. Search suggestions expose combobox/listbox semantics and arrow/enter/escape keyboard behavior.
- Normal text contrast target is at least 4.5:1 in both themes. Do not rely on color alone for availability or status.

## Anti-patterns

- Do not use the generic three-step conversion funnel for the homepage; users need to search and compare listings immediately.
- Do not use neon, saturated emerald/orange, gradients, glow, glassmorphism, gratuitous shadows, emoji icons or stock-looking decorative badges.
- Do not bury search under a separate section, use placeholder-only labels, clip filter chips, or show an empty result without recovery guidance.
- Do not replace real listing data with invented ratings, prices, city counts or cover imagery.

## Source references

- UI UX Pro Max: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill
- Anthropic Frontend Design: https://github.com/anthropics/skills/tree/main/skills/frontend-design
- Vercel Web Design Guidelines: https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines
- Frontend Design Audit: https://github.com/mistyhx/frontend-design-audit
- Vercel React Best Practices: https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices
