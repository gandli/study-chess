# Games Page

- **Target files:** `components/GamesClient.tsx`, `app/games/page.tsx`, `lib/playerTabs.ts`
- **Screenshot:** `docs/design-references/games-1440x900.png`
- **Interaction model:** click/form-driven + client state tabs

## Structure
1. Header + stats (`Title matches 54`, `Candidates 36`, `Elite events 375`, `432,591 games from 1749 to 2026`).
2. Search form (Player / Against / Opening / Search / More filters with side, result, from, to, elite).
3. Showcase (2026 Geneva, Sindarov 7.5–5.5 Dommaraju, 13 game buttons, active Game 12, board, legend, CTA).
4. `Every title match` (54), `Candidates` (36), `Elite tournaments` grid.
5. `Start with one of these` cards (board → title → description).
6. `Super grandmasters`: header + 5 tabs + dynamic description + list; tabs switch 5 exact lists (All time 60, Playing now 60, Legends 60, Before ratings 60, World champions 18). Active tab: `bg-tint font-semibold text-accent` + `aria-pressed=true`.
7. `Openings`: 24 rows linking `/openings/<slug>`.

## Behaviors
- Tab click updates list + description; player link `/games/search?player=<+ encoded>`.
- Search submits query params and paginates 20/page.

## Content
- `Super grandmasters` tab descriptions:
  - All time / Playing now / Legends: `Ordered by highest classical rating`
  - Before ratings: `Masters from before ratings, ordered by games kept`
  - World champions: `Most recent champion first`
