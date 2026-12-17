# Design Tokens & Global Styles (extracted from live original)

## CSS variables (`:root`)
```
--page: #fff
--surface: #fff
--ink: #10142a
--muted: #555a70
--line: #dfe2ec
--accent: #1a3fd0
--on-accent: #fff
--tint: #f1f4fe
--danger: #b3261e
--warning: #8a5300
--success: #1b6e3c
--draw: #b4b9c9
--square-light: #e8edfa
--square-dark: #7189cf
--mark: #ffdf3d
```

## Typography
- Body: `"Atkinson Hyperlegible Next", system-ui, sans-serif` (variable weight)
- Display/headings: `"Sofia Sans Extra Condensed", "Sofia Sans Extra Condensed Fallback", "Arial Narrow", sans-serif`
- Base heading rule: `h1,h2,h3 { font-family: var(--font-display); text-wrap: balance; letter-spacing: -0.005em; line-height: 1.08; }`
- `h1` hero letter-spacing `-6.12px` at 1440 (`-0.02em` on `.opening-name`)
- Body antialiasing: `-webkit-font-smoothing: antialiased`

## Board / pattern
- `.hatched` light squares: `repeating-linear-gradient(135deg, var(--accent) 0 1px, transparent 1px 4.5px)`
- `.opening-mark`: 12.5% × 12.5%, `background: var(--mark)`
- `.opening-piece` transition: `left/top 0.5s cubic-bezier(0.22,0.8,0.3,1)`
- Board coordinates rendered outside the board on `/game`, `/play`, `/openings/[slug]`

## Header / footer
- Header nav: `studychess` logo, `Master games`, `Openings`, `Play your coach`; mobile menu toggle; language toggle hidden in pixel-parity mode.
- Footer tagline: “The explanations come from Stockfish, the rules of chess and master games. No AI writes them.”
- Footer credits: Lumbra's Gigabase (CC BY-NC 4.0), PGN Mentor, Lichess broadcasts, Stockfish.js (GPL-3.0).
