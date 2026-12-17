# API / data audit (from HARs + probes)
- All data served by Next.js server components via RSC (`?_rsc=`), no public JSON list API for games.
- `GET /api/blueprint?moves=<uci,csv>` -> `{blueprint:{name,homes:{w:{pieces:[{from,type,to,via,share,why,then}],pawns:[{from,to,share}],at,scene:{id,white,black,year,moves,at}},b:{...}}, ...}|null}` (1256 B for a Semi-Slav line).
- `GET /api/pasted` (400 without params), `POST /api/mistakes`, `POST /api/feedback`, `GET /api/models`, `GET /api/examples` (400).
- `/games/search?q=` -> HTML page; `/openings/line?moves=` -> RSC; `/openings/<slug>` pages for sicilian-defense, ruy-lopez, english-opening, queens-gambit-declined, kings-indian-defense, french-defense, nimzo-indian-defense, caro-kann-defense.
- Engine: web worker `/engine/stockfish-19-lite-single.js` (Stockfish 19 lite single-thread wasm). Browser fetches it as octet-stream.
- `/game/194136?view=analysis&ply=0` RSC; `/game/460449..460461` prefetched from /games list.
- Footer data credits: Lumbra's Gigabase (CC BY-NC 4.0), PGN Mentor, Lichess broadcasts, Stockfish.js (GPL-3.0).
