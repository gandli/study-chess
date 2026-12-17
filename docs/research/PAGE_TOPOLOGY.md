# Page Topology (live original, re-extracted 2026-12-17)

## Global shell
- `header` sticky top: logo `studychess`, links `Master games` (/games), `Openings` (/openings), `Play your coach` (/play), mobile hamburger.
- `main` max-width 1440px, horizontal padding 16px (24px ≥sm).
- `footer` border-top: tagline + source credits.

## `/` Home
1. **Hero** (`section`, sticky scroll stage, 460dvh): giant `studychess` word, `Learn the plans in master games, and practise them against a coach.`, buttons `Play your coach` and `Choose a master game`.
2. **Opening scroll demo**: board stage with pieces moving across 5 scenes (24.Rxd4, 27...Ka4, 35...Kd1, 39.Qxh8), yellow marks, trail polyline, text cards; scroll-driven via sticky + `getBoundingClientRect()`.
3. **Coach section**: “A coach that stops you when you go wrong, and says why.” + coach board with rings c6/e6 and highlights d5/c3.
4. **Master games section**: “432,591 master games, from 1749 to 2026.” + 4 featured library cards (353367, 352542, 194136, 350819).
5. **Featured game section**: “Kasparov vs Topalov, 1999” CTA.

## `/games` Master games
1. Page header: “Master games” + description; stats `Title matches 54`, `Candidates 36`, `Elite events 375`; stats line `432,591 games from 1749 to 2026`.
2. Search form: Player, Against, Opening, `Search`, `More filters` details (side, result, from, to, both players 2600+).
3. Default showcase: kicker `LATEST WORLD CHAMPIONSHIP · 2026 · GENEVA, SWITZERLAND`; `Sindarov 7.5–5.5 Dommaraju`; 13 game buttons; active Game 12 caption + board; legend; CTA `All 13 games of the match`.
4. `Every title match` list (54 rows), `Candidates` grid (36), `Elite tournaments` grid.
5. `Start with one of these` 4 featured game cards (board → title → description).
6. `Super grandmasters` section with 5 filter tabs (`All time`, `Playing now`, `Legends`, `Before ratings`, `World champions`) and dynamic list + description.
7. `Openings` list (24 rows) with links to `/openings/<slug>`.

## `/game/[id]`
- Header: `White vs Black, Year`; follow control `You follow [White] [Black]`; link `Full analysis` → `?view=analysis&ply=0`.
- Workspace grid: left rail Words glossary; center board + player rows + eval bar + controls (prev, Next, flip, Analyze this position) + story chapter; right rail Plans card + key moves.
- Story: chapter label, title, intro paragraph, opening goals list, key moves list, Start button.
- Plans: side tabs (white/black), plan bullets, progress bar, opening goals `<details>`.

## `/openings`
- Header “Openings”, description, search form `Find an opening or variation` + `Open` button, link `Or start from the first move` → `/openings/line?moves=`.
- `Pick one to learn` grid: 8 featured opening cards (board + title + games count), followed by 16-row rest list.

## `/play`
- Header “Play your coach”, description.
- Pre-start form: Your colour radio (White/Black/Random), coach strength radio (Hard/Extra hard), checkbox “Ask me questions, and stop me when I make a mistake”, `Start playing`.
- Post-start: board + coach dialog + move input/status.
