# Behaviors & Interaction Sweep (re-extracted 2026-12-17)

## `/` scroll-driven hero
- `.opening` height 460dvh, `.opening-stage` sticky top 2rem.
- Scroll model: `progress = clamp((32 - opening.getBoundingClientRect().top) / (opening.offsetHeight - stage.offsetHeight), 0, 1)`; `enter = min(progress/0.24, 1)`; `rise = enter²(3-2enter)`; `tilt = 56*(1-rise)`.
- 5 scenes switch at scrollY ≈ 826 / 1328 / 1830 / 2333 / 2835 (1440×900); card 0/1 both intro, then 24.Rxd4, 27...Ka4, 35...Kd1, 39.Qxh8.
- Piece positions, gone pieces, yellow marks (d1/d4, a5/a4, d2/d1, a2/h8) and trail polyline update per scene.

## `/games`
- Search form submits to `/games/search` (or `/games` query params) with player/opponent/opening/side/result/from/to/elite; URL params preserved; pagination 20 per page.
- Super grandmasters tabs are click-driven state switches (5 lists, `aria-pressed`):
  - All time: 60 rows, “Ordered by highest classical rating”
  - Playing now: 60 rows, same subtitle
  - Legends: 60 rows, same subtitle
  - Before ratings: 60 rows, “Masters from before ratings, ordered by games kept”
  - World champions: 18 rows, “Most recent champion first”
- Player links go to `/games/search?player=<name with + spaces>`.
- Openings links `/openings/<slug>`.
- Start cards link `/game/{353367,352542,194136,350819}`.

## `/game/[id]`
- Follow radios switch perspective (flips board, swaps player rows, changes story “You follow …”).
- Prev / Next step through plies; flip rotates board; `Analyse this position` opens Stockfish analysis; `Start` begins guided chapter/key moves.
- Key-move list and Plans card are interactive (click a key move jumps to ply; plans tab switches white/black).
- `?view=analysis&ply=N` loads analysis view at ply N.
- Board coordinates outside; sound effects on move.

## `/openings`
- Search input name `name`, submit `Open` navigates to `/openings/line?name=...`.
- Card links to `/openings/<slug>`; rest list 16 fixed rows.
- `/openings/[slug]` board has outside coordinates.

## `/play`
- Radios: side (w/b/random), level (hard/full); checkbox questions.
- Start transitions to game: coach replies via Stockfish; explanations shown; illegal moves rejected; move sounds via Web Audio.
- State persisted in localStorage `studychess-play-v1`; refresh resumes.
- Board coordinates outside.

## Language
- Original is English-only. Replica adds zh/EN toggle (hidden for pixel parity), localStorage key `studychess-lang`, all copy translated.

## Responsive
- Breakpoints: mobile default, `sm` 640, `lg` 1024, `xl` 1280, `2xl` 1536, `min-[1400px]`.
- 1440×900 and 390×844 screenshots; tablet 768 checked for no horizontal overflow.


## Re-extraction 2026-12-17 (interactive parity)
- `/games` search form serializes all controls to `/games/search?player=…&opponent=&opening=&side=any&result=any&from=&to=…`; more-filter labels are "Player's colour" / "Player's result" with options Either/White/Black and Any/Won/Lost/Drew.
- `/games/search` is a full results page (40 rows/page, stats line, sort tabs Strongest players/Newest/Oldest/Shortest, player rows with scores/ratings, pagination) — not a generic search page.
- `/games` "Super grandmasters" tabs work and switch 5 datasets (60/60/60/60/18 rows).
- `/openings` form submits GET to `/openings/line`; `name` redirects to `/openings/<slug>` when matched, otherwise shows the not-found message on `/openings/line`.
- `/play` setup uses real radio inputs (side=w/b/random, level=hard/full) inside labels with `has-focus-visible` outline classes.


## Analysis view (`/game/[id]?view=analysis&ply=N`)

- Triggered by the standard game page link `Full analysis` / `Take me through this game` (query `view=analysis`). Header shows `White 0-1 Black` (last names), opening/event/date, and link back to `/game/[id]`.
- Three-column workspace: sticky board on the left (outside coordinates, eval bar, top/bottom player names + ratings, Go-to-start / Back / Next / flip controls, position assessment); middle `.talk` study column; right aside with winning-chance sparkline, key moments, full move list, game summary, review table and plans.
- Middle column mode tabs `Read | Analyse | Guess White | Guess Black`:
  - Read: at ply 0 shows `Starting position` instructions; after moving shows move heading (`1. d4`, `12... c5`) based on the selected ply.
  - Analyse: `Try your own move` instructions + live Stockfish MultiPV best-moves list (`Best` / `Just as good`, evaluation, SAN via chess.js, Why? toggle).
  - Guess White / Guess Black: prompts the learner to find the best move for that side and reveals the engine answer.
- `Next` / Back / arrow keys / clicking moves or key moments updates the position, board and URL `?view=analysis&ply=N`; mode switches and plan tabs update in place.
