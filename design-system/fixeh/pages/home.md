# Homepage Override

## Required information hierarchy

1. One clear h1 that tells the user they can find a padel court.
2. A brief explanation of the booking task, with real club/court counts only when the API provides them.
3. An integrated search dock: club/court autocomplete, city and date, plus a single search button.
4. Dynamic city shortcuts derived from the returned clubs.
5. Results title + visible result count + quick availability filters + reset action.
6. Club directory cards with real cover image, club identity, city/area, rating, today's (or selected date's) availability and starting price.
7. Keep existing services section after listings.

## Search behavior

- Query matching is Persian-normalized (Arabic yeh/kaf are normalized), across club name, city, tags, court name and court features.
- While typing, show up to six matching club/court/city suggestions. Selection applies the corresponding query/city and moves focus to results.
- Arrow Up/Down changes the active suggestion; Enter selects; Escape closes suggestions.
- The result list updates from the same state used by the search form. A no-result state explains the problem and offers real city shortcuts plus reset.

## Visual direction

- Hero is image-led, uses `/banners/hero.webp`, and has a substantial readable dark overlay.
- Align the headline and copy to the RTL start edge. Keep the image visible as the hero's visual anchor.
- Search dock is a wide light surface in light mode and a raised dark surface in dark mode, with persistent labels and clear field boundaries.
- Do not create a second palette or add motion. Cards use their API-provided image or a quiet abstract fallback.

## Discovery rails
- Keep the homepage vertically compact after the hero; avoid oversized blank gaps between discovery areas.
- Show a dedicated horizontal rail for featured courts and a separate rail for joinable open games.
- Rails are manually controlled, touch-scrollable, keyboard-focusable, and locally scroll-snapped; never auto-rotate or create page-level horizontal overflow.
- Court cards use the API's actual court image, club, city, rating, and hourly rate. Open-game cards use the public `home/open-matches` response and only show matches with free spots.
- Empty, loading, and unavailable states must be explicit; do not fabricate open matches.

- The courts rail alone may use a one-time, viewport-triggered staggered entrance: short vertical travel, opacity recovery, ease-out arrival, and a small index-based delay. Never repeat or auto-loop it. Respect `prefers-reduced-motion`; keep open-game cards and all other page elements static.

- Club directory price sort has only two price orders: cheapest and most expensive. Use each club's `minHourlyRate`; clubs without a published minimum rate stay last. Do not invent a best-selling/popularity metric.
