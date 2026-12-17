# Play Page

- **Target file:** `app/play/page.tsx`
- **Screenshot:** `docs/design-references/play-1440x900.png`
- **Interaction model:** form → interactive game vs Stockfish

## Structure
- Header `Play your coach`, description.
- Form: radio `side` (w/b/random), radio `level` (hard/full), checkbox questions, `Start playing`.
- Post-start: board with outside coordinates, coach dialog/messages, move input/status, result.

## Behaviors
- Start begins game; legal moves validated; Stockfish replies; coach explanations derived from engine/rules.
- Web Audio sounds (`playSound`, `soundForMove`).
- localStorage `studychess-play-v1` persists fen/history/messages/result; refresh resumes pending coach turn.
