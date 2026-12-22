# Colour water sort report

Made by `node tools/verify-watersort.js --report docs/WATERSORT-REPORT.md`. Every number below was measured by the code in this repo; nothing is copied from the design spec. Items that were not measured are listed at the end.

**Rule (catalog version 2): one pour moves exactly one layer.** The 57 boards are the same boards as in catalog version 1; every fewest-pours count, solution, dead-end rate and difficulty score below was measured again under the one-layer rule. Target ranges are unchanged. Counts are one-layer pours, so they are higher than the old whole-run counts (the old count is never more than the new one).

## 1. What was checked for every level

- Rebuilt from its seed: same board, same hash (reverse-scramble levels also replay their trace on the real engine).
- Solved again with A* (exact, limit 5,000,000 states / 120 s) and, where it can finish inside 3,000,000 states / 60 s, with breadth first search too. Both must give the same fewest pours.
- The stored best solution replays pour by pour on the real engine and ends solved.
- Dead-end rate and difficulty score recomputed.

Result: **57 of 57 levels pass every check** (0 fail).


Breadth first search also finished on all 57 levels and agreed with A* on every one.

## 2. Levels per tier: target against measured

| tier | levels | target fewest pours | measured fewest pours (min / mean / max) | in range | exact (best count shown) | reverse scramble | random deal |
|---|---:|---|---|---:|---:|---:|---:|
| beginner | 12 | 4–10 | 4 / 8.2 / 11 | 9 | 12 | 12 | 0 |
| easy | 15 | 8–20 | 9 / 15.5 / 21 | 13 | 15 | 13 | 2 |
| normal | 15 | 18–38 | 19 / 27.7 / 34 | 15 | 15 | 1 | 14 |
| challenge | 15 | 35–120 | 37 / 54.1 / 65 | 15 | 15 | 0 | 15 |

Total levels in the catalog: **57** (planned 57).

How the boards were made (catalog version 1, boards frozen since): a level is made by the reverse scramble (generator.generate, trace replayed on the real engine) whenever a scramble lands inside the tier target range and is closest to the planned count. Where a scramble cannot reach the tier target range (it stops at about 34 pours with 14 colours, because only 2 empty bottles leave few reversible steps), the level is a seeded random deal and its fewest pours is proved by A* and breadth first search instead of by a trace. Which method made a level is recorded in the catalog (`method`). The spec asked for scramble boards only; this is a departure, listed for the product owner.
The spec ranges are not reached at the top: the largest fewest-pours count found is 65 (spec challenge range goes to 120). Nothing was tuned to close that gap.

## 3. Dead-end sampling against the spec table

Rule: 200 random walks of up to 40 pours from each start board, every pour chosen uniformly among legal pours (seeded). *Walk rate* = share of walks that end stuck (no legal pour, not solved). *State rate* = share of all boards seen that are stuck. A wrong tap by a child is never counted. The spec targets are listed for comparison; the levels were NOT tuned to them.

| tier | spec target (walk rate) | measured walk rate min / mean / max | levels inside the target | measured state rate mean |
|---|---|---|---:|---:|
| beginner | 0–10% | 0% / 0.1% / 1.5% | 12 of 12 | 0% |
| easy | 5–25% | 0% / 1.2% / 8.5% | 1 of 15 | 0% |
| normal | 15–40% | 0% / 12.7% / 43% | 2 of 15 | 0.4% |
| challenge | 25–65% | 10.5% / 48.3% / 73.5% | 12 of 15 | 2.2% |

## 4. Solver measurements

| tier | A* states expanded (max) | A* time ms (max) | breadth first search finished |
|---|---:|---:|---:|
| beginner | 245 | 1 | 12 of 12 |
| easy | 2733 | 13 | 15 of 15 |
| normal | 19659 | 68 | 15 of 15 |
| challenge | 107074 | 477 | 15 of 15 |

Levels without a proved fewest-pours count (completion only, no best count shown): **0**.

## 5. Levels outside the spec target

- beginner-08: 4 colours, 6 bottles, fewest one-layer pours 11, target 4–10 (above the top of the range by 1). The board is kept and the target is not changed (one-layer rule, catalog version 2).
- beginner-10: 4 colours, 6 bottles, fewest one-layer pours 11, target 4–10 (above the top of the range by 1). The board is kept and the target is not changed (one-layer rule, catalog version 2).
- beginner-11: 4 colours, 6 bottles, fewest one-layer pours 11, target 4–10 (above the top of the range by 1). The board is kept and the target is not changed (one-layer rule, catalog version 2).
- easy-14: 6 colours, 8 bottles, fewest one-layer pours 21, target 8–20 (above the top of the range by 1). The board is kept and the target is not changed (one-layer rule, catalog version 2).
- easy-15: 6 colours, 8 bottles, fewest one-layer pours 21, target 8–20 (above the top of the range by 1). The board is kept and the target is not changed (one-layer rule, catalog version 2).

## 6. Colours and patterns

Thresholds were taken from the plan and **not lowered**. Measured smallest values over all pairs:

| check | limit | measured |
|---|---:|---:|
| colour difference DeltaE 2000, all pairs | 18 | 20.66 (colours 3 and 7) |
| after protan simulation | 8 | 10.65 |
| after deutan simulation | 8 | 10.56 |
| after tritan simulation | 8 | 11.78 |
| pattern mark on its liquid, WCAG contrast | 4.5 | 5.13 |
| two patterns compared, smallest share of the tile that differs when one is slid over the other | 10% | 10.42% (dot-big / rings) |
| thinnest pattern stroke (tile units) | 3 | 3 |
| smallest clear space between marks (tile units) | 6 | 7 |

Colour is never the only clue: each of the 14 liquids has its own pattern, bound by number.

## 7. Layout

| screen (width x board height) | bottles 5–16 all keep touch ≥ 48, body ≥ 44, pattern ≥ 36, layer ≥ 18 | needs up/down scroll for |
|---|---|---|
| 375 x 467 | yes | none |
| 360 x 440 | yes | 16 bottles |
| 768 x 824 | yes | none |

## 8. Not measured (未驗證)

- Real devices (iPad, iPhone, Android, older Windows): the layout is arithmetic only; no screen was drawn.
- Whether a 5–6 year old tells the 14 patterns apart and reads a 16-bottle board; no child was observed.
- How the placeholder colours and patterns look on a real screen or in the Capacitor web view.
- Spoken lines: all 15 are pending recording; wording not heard aloud.
