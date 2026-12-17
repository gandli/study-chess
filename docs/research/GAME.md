# GAME.md — study.chess behavior spec (from live probes)

This spec records the observable behavior of https://study-chess-silk.vercel.app/ so the replica can be verified state-by-state (rea-games method). Everything below was read from the live site with agent-browser probes on 2026-12-17.

## Global shell
- Header links: brand `studychess`, `Master games` → `/games`, `Openings` → `/openings`, primary CTA `Play your coach` → `/play`.
- Footer attribution (verbatim): Lumbra's Gigabase (CC BY-NC 4.0), PGN Mentor, Lichess broadcasts; Engine Stockfish.js (GPL-3.0).
- Design tokens and fonts are recorded in `DESIGN_TOKENS.md`; board coordinates sit outside the board on `/play`, `/openings/[slug]` and `/game/[id]`.

## `/games` (landing + search entry)
- `main form` has `action="/games/search"`, method GET.
- Fields in DOM order: `player`, `opponent`, `opening`, submit `Search`, then `<details>` "More filters" with `side` (`any` = "Either", `white`, `black`), `result` (`any` = "Any", `won`, `lost`, `drawn`), `from`, `to`, checkbox `elite=1`.
- Submitting serializes every control in order, including empty strings and `side=any&result=any`:
  `/games/search?player=Magnus+Carlsen&opponent=&opening=&side=any&result=any&from=&to=`
- "Super grandmasters" has 5 working tabs (`aria-pressed`): All time, Playing now, Legends, Before ratings, World champions; each swaps description and 60/60/60/60/18 rows.
- "Start with one of these" cards link `/game/{353367,352542,194136,350819}` with exact board FEN/highlight pairs.

## `/games/search` (results page)
- Same form component as `/games`, pre-filled with query values.
- Result header: h2 = query subject; stats line for a player:
  `6,718 games: 3,397 won, 2,241 drawn, 1,080 lost. Peak rating 2882`.
- Sort tabs: Strongest players (default, no `sort` param), Newest (`sort=newest`), Oldest (`sort=oldest`), Shortest (`sort=shortest`).
- 40 result rows per page. Each row is an `<a href="/game/{id}">` with two player lines (score `1`/`0`/`½`, name, rating), opening/event column, year and move count. Winner's score and name are bold (`font-semibold`).
- Pagination: `1 to 40 of 6,718` plus `Next` link with `page=2` (preserving query).

## `/openings`
- Search form `action="/openings/line"` method GET, input `name`, button `Open`.
- `/openings/line?name=Sicilian+Defense` redirects (client-side) to `/openings/sicilian-defense`.
- `/openings/line?name=xyzzy` stays on `/openings/line` and shows:
  `No opening is called "xyzzy". Try its main name, like Sicilian, London or Caro-Kann.` + `Choose another opening`.
- 8 featured opening cards use the classic SVG piece set with no drop-shadow and yellow `bg-mark` on the last two squares; remaining list is the fixed 16-row rest list.

## `/game/[id]`
- Replay board with prev/next/flip controls; `Next` advances one ply, final position shows result.
- Follow control is a radio group (white/black) styled as segmented buttons; h1 renders `White vs Black, Year` with year muted.
- `Full analysis` navigates to `/game/{id}?view=analysis&ply=0`.
- Words/Plans sidebars: plans card has white/black tabs, plan list, progress bar and opening goals details; story chapter has key moves list.
- Game 194136 curated key moves (4): 12... "Let the pawn on h7 go to get active", 15... "Plant the bishop on d4", 16... "Plant the knight on g4", 16... "Let the knight on g4 go to get active".

## `/play`
- Setup screen (before start): colour radio group `name=side` (`w`/`b`/`random`, labels White/Black/Random), strength radio group `name=level` (`hard`/`full`, labels Hard/Extra hard), checkbox checked by default "Ask me questions, and stop me when I make a mistake", submit button "Start playing".
- Selected label style: `border-accent bg-accent font-semibold text-on-accent`; unselected: `border-line bg-surface hover:border-muted`; radio inputs are `sr-only` with `has-focus-visible:outline-*` on label.
- After start: board with outside coordinates, player move → Stockfish reply, coach message with evaluation/explanation; state persists in `localStorage` key `studychess-play-v1`; sounds via Web Audio API.


## Analysis study mode (`?view=analysis&ply=N`)

The game header link opens an immersive study view (3-column workspace). Board controls update `ply` and URL; study modes `Read`, `Analyse`, `Guess White`, `Guess Black` sit above live Stockfish best moves; right rail shows winning-chance sparkline, key moments, clickable moves, review and plans. Verified at 1440 and 390 (no horizontal overflow; board 580px / 310px).

### /play 计划弹窗标注（2026-12-17）

`Show me plans` → `Skip to the plans` → `Show it on the board` 打开 `dialog.moment`（`aria-label` 为计划标题）。弹窗棋盘标注三件套：上一步的起止格黄底（`rgba(255,223,61,0.72)`）、被威胁棋子所在格绿色粗框（`#14582f`，4px 内嵌）、从走子格到目标格的肘形红箭头（`#c62f23`，0.65 不透明度，先沿 file 再沿 rank，起点缩进约 6% 格宽）。遮罩为纯色 `rgba(16,20,42,0.3)`，无模糊。
