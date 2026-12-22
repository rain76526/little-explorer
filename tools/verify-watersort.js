#!/usr/bin/env node
/* Offline check of the whole colour water sort catalog. It trusts nothing recorded in the catalog except the board and the
   seed: it rebuilds each board from its seed, solves it again with A*, checks the stored solution pour by pour on the real
   engine, and recomputes the recorded numbers. Breadth first search is used as a second, independent answer on every
   level it can finish within its limit.
   Run:  node tools/verify-watersort.js                      (prints a summary; exit 1 if anything fails)
         node tools/verify-watersort.js --report docs/WATERSORT-REPORT.md   (also writes the report) */
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', 'src', 'minigame', 'watersort');
const prng = require(path.join(root, 'prng.js'));
const engine = require(path.join(root, 'engine.js'));
const solver = require(path.join(root, 'solver.js'));
const gen = require(path.join(root, 'generator.js'));
const metrics = require(path.join(root, 'metrics.js'));
const palette = require(path.join(root, 'palette.js'));
const layout = require(path.join(root, 'layout.js'));
const catalog = require(path.join(root, 'catalog.js'));

const OFFICIAL = { maxStates: 5000000, maxMs: 120000 };
const BFS_LIMIT = { maxStates: 3000000, maxMs: 60000 };

function verifyLevel(l, opts) {
  const problems = [];
  const bad = (m) => problems.push(m);
  const board = gen.parseBoard(l.board);
  const out = { id: l.id, problems };
  if (prng.fnv1a(l.board) !== l.hash) bad('hash');
  if (board.length !== l.bottles || l.bottles !== l.colors + l.empty) bad('bottle count');
  if (l.colors > 14 || l.bottles > 16) bad('over 14 colours / 16 bottles');
  const count = {};
  board.forEach((b) => { if (b.length > l.capacity) bad('over capacity'); b.forEach((c) => { count[c] = (count[c] || 0) + 1; }); });
  if (Object.keys(count).length !== l.colors || Object.values(count).some((n) => n !== l.capacity)) bad('layer counts');
  if (engine.isSolved(board)) bad('already solved');
  // rebuilt from its seed
  const p = { colorCount: l.colors, bottleCount: l.bottles, capacity: l.capacity };
  const g = l.method === 'scramble' ? gen.generate(l.seed, Object.assign({ scrambleSteps: l.scrambleSteps, minGain: l.minGain }, p), 300) : gen.randomDeal(l.seed, p, 300);
  if (!g || g.text !== l.board) bad('not rebuilt from its seed');
  if (g && l.method === 'scramble' && !gen.replayTrace(g.board, l.capacity, g.trace)) bad('scramble trace does not replay');
  // stored solution on the real engine
  let cur = engine.copyBoard(board), legal = true;
  for (const [f, t, a] of l.solution) {
    const m = engine.findMove(cur, l.capacity, f, t);
    if (!m || m.amount !== a) { legal = false; break; }
    cur = engine.applyMove(cur, m);
  }
  if (!legal) bad('stored solution has an illegal pour'); else if (!engine.isSolved(cur)) bad('stored solution does not finish');
  if (l.optimalMoves !== null && l.solution.length !== l.optimalMoves) bad('solution length differs from optimalMoves');
  // solve again, independently
  const a = solver.astar(board, l.capacity, OFFICIAL);
  out.astar = { status: a.status, moves: a.moves, expanded: a.expanded, ms: a.ms };
  if (l.optimalMoves !== null) { if (a.status !== 'optimal' || a.moves !== l.optimalMoves) bad('A* disagrees: ' + a.status + ' ' + a.moves); }
  if (l.optimalMoves !== null && a.expanded !== l.statesExpanded) bad('statesExpanded differs');
  // breadth first search, where it can finish
  if (!opts.noBfs) {
    const b = solver.bfs(board, l.capacity, BFS_LIMIT);
    out.bfs = { status: b.status, moves: b.moves, ms: b.ms };
    if (b.status === 'optimal' && l.optimalMoves !== null && b.moves !== l.optimalMoves) bad('breadth first search disagrees: ' + b.moves);
    if (b.status === 'unsolvable') bad('breadth first search says unsolvable');
  }
  const d = metrics.deadEndStats(board, l.capacity, l.seed);
  if (d.deadEndWalkRate !== l.deadEndWalkRate || d.deadEndStateRate !== l.deadEndStateRate) bad('dead-end rates differ');
  if (metrics.difficultyScore(l) !== l.difficultyScore) bad('difficultyScore differs');
  const inRange = l.optimalMoves !== null && l.optimalMoves >= l.targetRange[0] && l.optimalMoves <= l.targetRange[1];
  out.inRange = inRange;
  if (l.optimalMoves !== null && l.optimalMoves < l.targetRange[0] && !l.belowTarget) bad('below its target range and not marked belowTarget');
  if (l.optimalMoves !== null && l.optimalMoves > l.targetRange[1] && !l.aboveTarget) bad('above its target range and not marked aboveTarget');
  return out;
}

function verifyAll(opts) {
  opts = opts || {};
  const results = catalog.levels().map((l) => verifyLevel(l, opts));
  return results;
}

function stats(arr) {
  if (!arr.length) return { min: null, max: null, mean: null };
  return { min: Math.min.apply(null, arr), max: Math.max.apply(null, arr), mean: Math.round(arr.reduce((a, b) => a + b, 0) / arr.length * 10) / 10 };
}

function report(results) {
  const levels = catalog.levels();
  const colorM = palette.measureColors();
  const L = [];
  const f = (x) => x === null || x === undefined ? '-' : (typeof x === 'number' ? (Math.round(x * 100) / 100) : x);
  L.push('# Colour water sort report', '', 'Made by `node tools/verify-watersort.js --report docs/WATERSORT-REPORT.md`. Every number below was measured by the code in this repo; nothing is copied from the design spec. Items that were not measured are listed at the end.', '',
    '**Rule (catalog version 2): one pour moves exactly one layer.** The 57 boards are the same boards as in catalog version 1; every fewest-pours count, solution, dead-end rate and difficulty score below was measured again under the one-layer rule. Target ranges are unchanged. Counts are one-layer pours, so they are higher than the old whole-run counts (the old count is never more than the new one).', '');
  L.push('## 1. What was checked for every level', '',
    '- Rebuilt from its seed: same board, same hash (reverse-scramble levels also replay their trace on the real engine).',
    '- Solved again with A* (exact, limit 5,000,000 states / 120 s) and, where it can finish inside 3,000,000 states / 60 s, with breadth first search too. Both must give the same fewest pours.',
    '- The stored best solution replays pour by pour on the real engine and ends solved.',
    '- Dead-end rate and difficulty score recomputed.', '',
    `Result: **${results.filter((r) => r.problems.length === 0).length} of ${results.length} levels pass every check** (${results.filter((r) => r.problems.length).length} fail).`, '');
  results.filter((r) => r.problems.length).forEach((r) => L.push('- FAIL ' + r.id + ': ' + r.problems.join('; ')));
  L.push('');
  const bfsDone = results.filter((r) => r.bfs && r.bfs.status === 'optimal').length;
  L.push(bfsDone === results.length ? `Breadth first search also finished on all ${results.length} levels and agreed with A* on every one.` : `Breadth first search finished on ${bfsDone} of ${results.length} levels (the rest hit its limit, so only A* proved them); on all ${bfsDone} it agreed with A*.`, '');

  L.push('## 2. Levels per tier: target against measured', '', '| tier | levels | target fewest pours | measured fewest pours (min / mean / max) | in range | exact (best count shown) | reverse scramble | random deal |', '|---|---:|---|---|---:|---:|---:|---:|');
  catalog.TIERS.forEach((t) => {
    const ls = catalog.levels(t), rs = results.filter((r) => r.id.indexOf(t + '-') === 0);
    const s = stats(ls.map((l) => l.optimalMoves).filter((x) => x !== null));
    L.push(`| ${t} | ${ls.length} | ${ls[0].targetRange.join('–')} | ${s.min} / ${s.mean} / ${s.max} | ${rs.filter((r) => r.inRange).length} | ${ls.filter((l) => catalog.showsBest(l.id)).length} | ${ls.filter((l) => l.method === 'scramble').length} | ${ls.filter((l) => l.method === 'random-deal').length} |`);
  });
  L.push('', `Total levels in the catalog: **${levels.length}** (planned 57).`, '',
    'How the boards were made (catalog version 1, boards frozen since): a level is made by the reverse scramble (generator.generate, trace replayed on the real engine) whenever a scramble lands inside the tier target range and is closest to the planned count. Where a scramble cannot reach the tier target range (it stops at about 34 pours with 14 colours, because only 2 empty bottles leave few reversible steps), the level is a seeded random deal and its fewest pours is proved by A* and breadth first search instead of by a trace. Which method made a level is recorded in the catalog (`method`). The spec asked for scramble boards only; this is a departure, listed for the product owner.',
    `The spec ranges are not reached at the top: the largest fewest-pours count found is ${Math.max.apply(null, levels.map((l) => l.optimalMoves))} (spec challenge range goes to 120). Nothing was tuned to close that gap.`, '');

  L.push('## 3. Dead-end sampling against the spec table', '',
    'Rule: 200 random walks of up to 40 pours from each start board, every pour chosen uniformly among legal pours (seeded). *Walk rate* = share of walks that end stuck (no legal pour, not solved). *State rate* = share of all boards seen that are stuck. A wrong tap by a child is never counted. The spec targets are listed for comparison; the levels were NOT tuned to them.', '',
    '| tier | spec target (walk rate) | measured walk rate min / mean / max | levels inside the target | measured state rate mean |', '|---|---|---|---:|---:|');
  const deadT = { beginner: '0–10%', easy: '5–25%', normal: '15–40%', challenge: '25–65%' };
  const deadR = { beginner: [0, 10], easy: [5, 25], normal: [15, 40], challenge: [25, 65] };
  catalog.TIERS.forEach((t) => {
    const ls = catalog.levels(t), s = stats(ls.map((l) => l.deadEndWalkRate * 100)), st = stats(ls.map((l) => l.deadEndStateRate * 100));
    const inside = ls.filter((l) => l.deadEndWalkRate * 100 >= deadR[t][0] && l.deadEndWalkRate * 100 <= deadR[t][1]).length;
    L.push(`| ${t} | ${deadT[t]} | ${f(s.min)}% / ${f(s.mean)}% / ${f(s.max)}% | ${inside} of ${ls.length} | ${f(st.mean)}% |`);
  });
  L.push('');

  L.push('## 4. Solver measurements', '', '| tier | A* states expanded (max) | A* time ms (max) | breadth first search finished |', '|---|---:|---:|---:|');
  catalog.TIERS.forEach((t) => {
    const rs = results.filter((r) => r.id.indexOf(t + '-') === 0);
    L.push(`| ${t} | ${Math.max.apply(null, rs.map((r) => r.astar.expanded))} | ${Math.max.apply(null, rs.map((r) => r.astar.ms))} | ${rs.filter((r) => r.bfs && r.bfs.status === 'optimal').length} of ${rs.length} |`);
  });
  const nonExact = levels.filter((l) => !catalog.showsBest(l.id));
  L.push('', `Levels without a proved fewest-pours count (completion only, no best count shown): **${nonExact.length}**.`, '');

  L.push('## 5. Levels outside the spec target', '');
  const off = levels.filter((l) => l.belowTarget || l.aboveTarget || l.optimalMoves < l.targetRange[0] || l.optimalMoves > l.targetRange[1]);
  if (!off.length) L.push('None.'); else off.forEach((l) => L.push(`- ${l.id}: ${l.colors} colours, ${l.bottles} bottles, fewest one-layer pours ${l.optimalMoves}, target ${l.targetRange.join('–')} (${l.aboveTarget ? 'above the top of the range by ' + (l.optimalMoves - l.targetRange[1]) : 'below the bottom of the range by ' + (l.targetRange[0] - l.optimalMoves)}). The board is kept and the target is not changed (one-layer rule, catalog version 2).`));
  L.push('');

  L.push('## 6. Colours and patterns', '',
    `Thresholds were taken from the plan and **not lowered**. Measured smallest values over all pairs:`, '',
    '| check | limit | measured |', '|---|---:|---:|',
    `| colour difference DeltaE 2000, all pairs | ${palette.LIMITS.deltaE} | ${f(colorM.minDeltaE)} (colours ${colorM.worst.deltaE.join(' and ')}) |`,
    `| after protan simulation | ${palette.LIMITS.deltaECvd} | ${f(colorM.minDeltaECvd.protan)} |`,
    `| after deutan simulation | ${palette.LIMITS.deltaECvd} | ${f(colorM.minDeltaECvd.deutan)} |`,
    `| after tritan simulation | ${palette.LIMITS.deltaECvd} | ${f(colorM.minDeltaECvd.tritan)} |`,
    `| pattern mark on its liquid, WCAG contrast | ${palette.LIMITS.contrast} | ${f(colorM.minContrast)} |`);
  let pd = 1, pw = '';
  for (let i = 0; i < 14; i++) for (let j = i + 1; j < 14; j++) { const d = palette.patternDifference(palette.PATTERNS[i].id, palette.PATTERNS[j].id, 24); if (d < pd) { pd = d; pw = palette.PATTERNS[i].id + ' / ' + palette.PATTERNS[j].id; } }
  L.push(`| two patterns compared, smallest share of the tile that differs when one is slid over the other | ${palette.LIMITS.patternDifference * 100}% | ${f(pd * 100)}% (${pw}) |`);
  L.push(`| thinnest pattern stroke (tile units) | ${palette.LIMITS.stroke} | ${Math.min.apply(null, palette.PATTERNS.map((p) => palette.minStroke(p.id)))} |`);
  L.push(`| smallest clear space between marks (tile units) | ${palette.LIMITS.gap} | ${f(Math.min.apply(null, palette.PATTERNS.map((p) => Math.min(palette.minGap(p.id), palette.openSpace(p.id)))))} |`, '',
    'Colour is never the only clue: each of the 14 liquids has its own pattern, bound by number.', '');

  L.push('## 7. Layout', '', '| screen (width x board height) | bottles 5–16 all keep touch ≥ 48, body ≥ 44, pattern ≥ 36, layer ≥ 18 | needs up/down scroll for |', '|---|---|---|');
  [[375, 667 - 200], [360, 640 - 200], [768, 1024 - 200]].forEach(([w, h]) => {
    const okAll = []; const scroll = [];
    for (let n = 5; n <= 16; n++) { const p = layout.plan({ count: n, capacity: 4, width: w, height: h }); okAll.push(p.reasons.length === 0); if (p.scrolls) scroll.push(n); }
    L.push(`| ${w} x ${h} | ${okAll.every(Boolean) ? 'yes' : 'NO'} | ${scroll.length ? scroll.join(', ') + ' bottles' : 'none'} |`);
  });
  L.push('');
  L.push('## 8. Not measured (未驗證)', '',
    '- Real devices (iPad, iPhone, Android, older Windows): the layout is arithmetic only; no screen was drawn.',
    '- Whether a 5–6 year old tells the 14 patterns apart and reads a 16-bottle board; no child was observed.',
    '- How the placeholder colours and patterns look on a real screen or in the Capacitor web view.',
    '- Spoken lines: all 15 are pending recording; wording not heard aloud.', '');
  return L.join('\n');
}

if (require.main === module) {
  const t0 = Date.now();
  const noBfs = process.argv.includes('--no-bfs');
  const results = verifyAll({ noBfs });
  const failed = results.filter((r) => r.problems.length);
  console.log('levels', results.length, 'failed', failed.length, 'ms', Date.now() - t0);
  failed.forEach((r) => console.log('FAIL', r.id, r.problems.join('; ')));
  const ri = process.argv.indexOf('--report');
  if (ri >= 0) { fs.writeFileSync(path.resolve(process.argv[ri + 1]), report(results)); console.log('report written'); }
  process.exit(failed.length ? 1 : 0);
}
module.exports = { verifyLevel, verifyAll, report };
