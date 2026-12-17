# Game Page `/game/[id]`

- **Target file:** `app/game/[id]/page.tsx`
- **Screenshot:** `docs/design-references/game-1440x900.png`
- **Interaction model:** click-driven replay + Stockfish analysis

## Structure
- Header `White vs Black, Year`; `You follow` segmented radios; `Full analysis` link (`?view=analysis&ply=0`).
- `.workspace.workspace-rail`: left `Words` rail; center board section with player rows (40px), eval bar (18px mobile / 10px desktop, height `100 - evalPct%`), board with outside coordinates, controls row (prev 44px, Next flex, flip 44px), `Analyse this position`, story; right `Plans` card.
- Story: chapter label, h2 title, intro `<ol>` key-move list, opening goals, key moves list, `Start` button.
- Plans: white/black tabs, plan list, progress segments, opening-goals `<details>`.

## Behaviors
- Follow radio flips board + swaps story/plans perspective.
- Prev/Next/Flip/Analyse; key moves jump to ply; Start begins guided replay; sounds via Web Audio.
- Game 194136 uses curated 4 key moves: 12...h5, 15...Bd4, 16...Ng4, 16...Ng4 (labels 12/15/16/16).
