# Colour water sort: where things are (domain only, no screen yet)

Nothing here is loaded by `index.html`. The game has no entrance, no screen and no sound until layout and polish are merged.

## Files

| file | job |
|---|---|
| `src/minigame/registry.js` | which mini-games exist, playable or coming soon |
| `src/minigame/progress.js` | progress on its own key `explorer-minigames-v1`; strict reading; read-only mode; read-back check |
| `src/minigame/watersort/prng.js` | seeded random numbers (mulberry32, version 1, pinned by test vectors) and the FNV-1a hash |
| `src/minigame/watersort/engine.js` | the rules: legal pours, solved, select/pour/undo/restart, dead end. The only place the pouring rule lives |
| `src/minigame/watersort/solver.js` | fewest pours (breadth first, A*), weighted A* for a reference solution, limits |
| `src/minigame/watersort/generator.js` | reverse scramble with a trace that replays on the real engine; seeded random deal |
| `src/minigame/watersort/metrics.js` | dead-end sampling, difficulty score |
| `src/minigame/watersort/palette.js` | 14 colours with fixed patterns, and the checks that measure them |
| `src/minigame/watersort/layout.js` | bottle positions as numbers |
| `src/minigame/watersort/catalog-data.js` | GENERATED level data. Do not edit by hand |
| `src/minigame/watersort/catalog.js` | tiers, unlock chain, which levels show a best count |
| `src/content/voice-lines-minigame.js` | 15 spoken lines, all pending recording, added by `voiceLines.register()` |
| `tools/gen-watersort-catalog.js` | builds catalog-data.js from seeds (about 20 minutes); `--check` compares with the file on disk |
| `tools/verify-watersort.js` | solves every level again and writes `docs/WATERSORT-REPORT.md` (about 10 seconds) |

## Guarantees and where they are locked

- The main save is never touched: the progress tests spy on the storage adapter and fail if any main-save key is read, set or removed, if `remove()` or `keys()` is ever called, or if the main-save source files name the mini-game key.
- A solved board means every colour sits together in one bottle (strict). A level is never "won" by an animation: the engine decides.
- A best count is stored and shown only for levels whose fewest pours was proved exactly; at present that is all 57.
- The solver answers `cap` or `timeout` when it runs out of room, never a guess. A level is never accepted on a timeout.
- Every pour the solver counts is a pour the engine allows (the tests compare the two on 200 random boards).
- The A* heuristic is checked on every state of three whole small games: never above the true distance, and consistent.

## Departures and open items for the product owner

1. **Boards**: the spec asks for reverse-scramble boards only. A scramble with two empty bottles stops near 34 pours (14 colours), so tiers whose target is higher use seeded random deals whose fewest pours is proved by the solver (field `method` in the catalog). All 57 levels are proved exactly.
2. **Spec ranges not reached**: the largest fewest-pours count is 49 (challenge range in the spec runs to 120). `challenge-01` (9 colours, 11 bottles) has 31 pours against a 35+ target; it is kept because the plan requires an 11-bottle / 9-colour level. Dead-end walk rates also differ from the spec table in places (see the report). Nothing was tuned to close these gaps.
3. **No 17–20 bottle levels**: capped at 14 colours and 16 bottles by the PM ruling.
4. Colours, patterns and the 15 spoken lines are placeholders for final art and recordings; ids stay fixed.
5. Not built on purpose: the entrance, tier and level picker, the screen, touch handling, sounds, the parent setting for the default tier.

## Rulings (from the product owner, via the PM)

1. Mixed generation is accepted (reverse scramble where it reaches the target, seeded random deal proved by the solver otherwise). The `method` field stays in the catalog. This departs from the spec, which asked for scramble boards only.
2. The current spread of fewest-pours counts is accepted: no wider range, no third empty bottle. `challenge-01` stays marked `belowTarget`.
3. Dead-end rates are reported as measured and are not tuned to the spec table.
