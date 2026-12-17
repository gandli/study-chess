# Playwright CLI gameplay + pixel comparison (2026-12-17)

Tool: `playwright-cli` 1.66.0, viewport 1440x900, separate sessions `-s=orig` (https://study-chess-silk.vercel.app/play) and `-s=rep` (http://localhost:3000/play).

Steps:
1. Open `/play`, click `Start playing` in both sessions, screenshot setup/start state.
2. Play `e2` -> `e4` on both boards using `[data-square="e2"]` and `[data-square="e4"]`.
3. Wait 4s for coach reply, screenshot after move.

Observed:
- Replica: `You play: e4 ...` then `Coach plays: e5 ...`.
- Original: `e4 is a known opening move.` then `I played c5.` (coach chose a different Stockfish reply, so the two boards diverge after move 1).
- Screenshots: `audit/screenshots/playwright-{orig,rep}-start.png`, `audit/screenshots/playwright-{orig,rep}-e4.png`.

Pixel diff (PIL ImageChops, 1440x900, channel delta >=16/255):
- Start/setup state: 24.29%
- After e4 + coach reply: 25.89%

Note: the start-state diff includes the replica's added language toggle and layout/content differences; after e4 the board positions differ (replica e5 vs original c5), which dominates the diff.
