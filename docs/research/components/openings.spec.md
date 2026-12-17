# Openings Page

- **Target files:** `app/openings/page.tsx`, `app/openings/[slug]/page.tsx`, `app/openings/line/page.tsx`
- **Screenshot:** `docs/design-references/openings-1440x900.png`
- **Interaction model:** form search + card links

## Structure
- Header `Openings`, description, form (`input[name=name]` + `Open` button, action `/openings/line`), link `Or start from the first move` → `/openings/line?moves=`.
- `Pick one to learn` grid: 8 cards with static classic-SVG boards (no drop-shadow), exact FEN + highlight squares (c7/c5, b5/f1, c4/c2, e7/e6, b1/c3, e7/e6, f8/b4, c7/c6), title, games count.
- Rest list 16 fixed rows (Slav 16,835 … Benoni 4,747).

## Responsive
- Desktop 4-col grid; mobile 2-col; no horizontal overflow.
