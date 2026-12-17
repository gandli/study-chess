# Home Hero & Scroll Demo

- **Target files:** `app/page.tsx`, `app/globals.css` (`.opening*` classes)
- **Screenshots:** `docs/design-references/home-1440x900.png`, `home-390x844.png`, `hero-*.png`
- **Interaction model:** scroll-driven sticky stage

## DOM / structure
- `.opening` (height 460dvh) → `.opening-stage` (sticky top 2rem) → giant word `.opening-name`, `.opening-words` copy/buttons, `.opening-table` board with `.opening-mark` squares, `.opening-trail` SVG polyline, 26 `.opening-piece` elements (inline SVG pieces, `data-gone`).
- Text cards `.opening-card[data-on]` for 5 scenes.

## Computed styles
- `.opening { --stage: calc(100dvh - 4rem); --size: min(94vw, calc(var(--stage) - 21rem)); height: 460dvh; }`
- `.opening-stage { height: var(--stage); position: sticky; top: 2rem; }`
- `.opening-name { font-size: min(21.5vw, 34dvh, 19.5rem); letter-spacing: -0.02em; line-height: 0.86; transform: translateY(calc(var(--rise) * -45%)); opacity: calc(1 - var(--rise) * 1.6); }`
- `.opening-words { transform: translateY(calc(var(--rise) * -17vw)); }`
- `.opening-table { perspective: 1500px; perspective-origin: 50% 20%; bottom: 1.5rem; }`
- `.opening-piece { transition: left 0.5s cubic-bezier(0.22,0.8,0.3,1), top 0.5s cubic-bezier(0.22,0.8,0.3,1); }`

## States
- Scene thresholds (scrollY at 1440×900): 0/600 intro; 1200 “White to move.”; 1800 “24.Rxd4”; 2400 “35...Kd1”; 3000+ “39.Qxh8”.
- Marks: d1/d4, a5/a4, d2/d1, a2/h8; trail polyline points from probe; pieces removed as captured.
- Implementation: scroll listener computes progress/enter/rise/tilt from `opening.getBoundingClientRect().top` and `opening.offsetHeight - stage.offsetHeight`.

## Content (verbatim)
- `Learn the plans in master games, and practise them against a coach.`
- Buttons: `Play your coach`, `Choose a master game`
- `432,591 master games, from 1749 to 2026.`
- Featured cards: Kasparov vs Topalov 1999, Karpov vs Kasparov 1985, Aronian vs Anand 2013, Fischer vs Spassky 1972.
