#!/usr/bin/env node
/* Builds src/minigame/watersort/catalog-data.js: the 57 colour water sort levels, offline.
   Run:  node tools/gen-watersort-catalog.js          (writes the file)
         node tools/gen-watersort-catalog.js --check  (does not write; fails if the file on disk differs from a fresh build)
   Everything is decided from seeds, so a fresh build is byte for byte the same file.
   For every level, candidates are tried in a fixed order: attempt 0..N-1, first by reverse scramble (generator.generate;
   its trace replays on the real engine), then by seeded random deal (generator.randomDeal). Each candidate is solved with
   A* (exact fewest pours). Only exactly proved candidates whose fewest-pours count is inside the tier's target range are
   kept, and the one closest to the level's planned count wins (reverse scramble wins ties). Nothing is accepted on a
   solver timeout or cap. The chosen level is solved again with the official limits (5,000,000 states, 120 s).
   The target ranges and plan are not tuned to the results: a level the search cannot place stays out and is reported. */
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', 'src', 'minigame', 'watersort');
const prng = require(path.join(root, 'prng.js'));
const engine = require(path.join(root, 'engine.js'));
const solver = require(path.join(root, 'solver.js'));
const gen = require(path.join(root, 'generator.js'));
const metrics = require(path.join(root, 'metrics.js'));

const CATALOG_VERSION = 1;
const CAPACITY = 4;
const OFFICIAL = { maxStates: 5000000, maxMs: 120000 };
const SEARCH = { maxStates: 1500000, maxMs: 20000 };
const ATTEMPTS = 24;

// tier plan: colours per level (in play order) and the target range of the fewest pours (design spec section 4;
// colours and bottles limited to 14 and 16 by the PM ruling)
const TIERS = [
  { id: 'beginner', n: 12, range: [4, 10], colors: [3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4] },
  { id: 'easy', n: 15, range: [8, 20], colors: [4, 4, 4, 4, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6] },
  { id: 'normal', n: 15, range: [18, 38], colors: [6, 6, 6, 7, 7, 7, 7, 7, 8, 8, 8, 8, 8, 8, 8] },
  // challenge: slot 1 is the required 9-colour / 11-bottle level. Its fewest pours cannot reach the spec range (a random deal with 9
  // colours and 2 empty bottles needs about 22-31 pours), so it is kept anyway and marked belowTarget; see docs/WATERSORT-REPORT.md.
  { id: 'challenge', n: 15, range: [35, 120], colors: [9, 11, 11, 11, 12, 12, 12, 13, 13, 13, 14, 14, 14, 14, 14], required: [0] }
];

function pad(n) { return (n < 10 ? '0' : '') + n; }
function pours(keys, board) { return solver.traceOnBoard(board, CAPACITY, keys, engine).map((m) => [m.from, m.to, m.amount]); }

function candidates(tier, i) {
  const levelId = tier.id + '-' + pad(i + 1);
  const colors = tier.colors[i];
  const desired = Math.round(tier.range[0] + (tier.range[1] - tier.range[0]) * i / (tier.n - 1));
  const out = [];
  for (let a = 0; a < ATTEMPTS; a++) {
    for (const method of ['scramble', 'random-deal']) {
      const seed = prng.seedFrom('watersort-v1:' + levelId + ':' + method + ':' + a);
      const params = { colorCount: colors, bottleCount: colors + 2, capacity: CAPACITY };
      let g, steps = null;
      if (method === 'scramble') {
        steps = Math.max(colors, desired + ((a % 5) - 2));
        g = gen.generate(seed, Object.assign({ scrambleSteps: steps, minGain: 0 }, params), 300);
      } else g = gen.randomDeal(seed, params, 300);
      if (!g) continue;
      const r = solver.astar(g.board, CAPACITY, SEARCH);
      if (r.status !== 'optimal') { out.push({ rejected: r.status }); continue; }
      out.push({ levelId, tier: tier.id, index: i + 1, method, attempt: a, seed, steps, colors, desired, g, r });
    }
  }
  return out;
}

function choose(tier, i) {
  const all = candidates(tier, i);
  const ok = all.filter((c) => !c.rejected && c.r.moves >= tier.range[0] && c.r.moves <= tier.range[1]);
  if (!ok.length && tier.required && tier.required.indexOf(i) >= 0) {
    const near = all.filter((c) => !c.rejected).sort((x, y) => (y.r.moves - x.r.moves) || x.attempt - y.attempt)[0];
    if (near) { near.belowTarget = near.r.moves < tier.range[0]; near.aboveTarget = near.r.moves > tier.range[1]; return { pick: near }; }
  }
  if (!ok.length) return { none: true, tried: all.length, rejected: all.filter((c) => c.rejected).length, seen: all.filter((c) => !c.rejected).map((c) => c.r.moves) };
  ok.sort((x, y) => (Math.abs(x.r.moves - x.desired) + (x.method === 'random-deal' ? 0.5 : 0)) - (Math.abs(y.r.moves - y.desired) + (y.method === 'random-deal' ? 0.5 : 0)) || x.attempt - y.attempt);
  return { pick: ok[0] };
}

function build() {
  const levels = [], missing = [];
  for (const tier of TIERS) {
    const used = new Set();
    for (let i = 0; i < tier.n; i++) {
      const c = choose(tier, i);
      if (c.none) { missing.push({ id: tier.id + '-' + pad(i + 1), tried: c.tried, rejected: c.rejected, seen: c.seen }); continue; }
      const p = c.pick;
      if (used.has(p.g.hash)) { missing.push({ id: p.levelId, duplicate: true }); continue; }
      used.add(p.g.hash);
      const final = solver.astar(p.g.board, CAPACITY, OFFICIAL);
      if (final.status !== 'optimal' || final.moves !== p.r.moves) { missing.push({ id: p.levelId, finalStatus: final.status }); continue; }
      const solution = pours(final.keys, p.g.board);
      const dead = metrics.deadEndStats(p.g.board, CAPACITY, p.seed);
      const rec = {
        id: p.levelId, tier: p.tier, index: p.index, method: p.method, seed: p.seed, branch: p.g.branch, generatorVersion: prng.GENERATOR_VERSION,
        scrambleSteps: p.steps, minGain: p.method === 'scramble' ? 0 : null,
        colors: p.colors, bottles: p.colors + 2, empty: 2, capacity: CAPACITY,
        board: p.g.text, hash: p.g.hash,
        optimalMoves: final.moves, referenceMoves: null, solution: solution,
        targetRange: tier.range, belowTarget: !!p.belowTarget || undefined,
        statesExpanded: final.expanded, deadEndWalkRate: dead.deadEndWalkRate, deadEndStateRate: dead.deadEndStateRate
      };
      rec.difficultyScore = metrics.difficultyScore(rec);
      levels.push(rec);
    }
  }
  return { levels, missing };
}

function render(levels) {
  const lines = levels.map((l) => '    ' + JSON.stringify(l));
  return `/* GENERATED by tools/gen-watersort-catalog.js - do not edit by hand; run the tool again instead.
   The colour water sort levels: for each level the start board (bottles joined with "|", bottom layer first, one letter per
   colour number), its hash, the seed and method that made it, the proved fewest pours with one best solution, and the
   numbers that describe it. See docs/WATERSORT-REPORT.md for how they were measured. */
(function (root, factory) {
  var data = factory();
  if (typeof module === 'object' && module.exports) module.exports = data;
  else { root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.watersort = root.LE.minigame.watersort || {}; root.LE.minigame.watersort.catalogData = data; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  return {
    catalogVersion: ${CATALOG_VERSION},
    generatorVersion: ${prng.GENERATOR_VERSION},
    levels: [
${lines.join(',\n')}
    ]
  };
});
`;
}

if (require.main === module) {
  const check = process.argv.includes('--check');
  const t0 = Date.now();
  const { levels, missing } = build();
  const text = render(levels);
  const file = path.join(root, 'catalog-data.js');
  console.log('levels', levels.length, 'missing', missing.length, 'ms', Date.now() - t0);
  missing.forEach((m) => console.log('MISSING', JSON.stringify(m)));
  if (check) {
    const disk = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : '';
    if (disk !== text) { console.log('catalog-data.js differs from a fresh build'); process.exit(1); }
    console.log('catalog-data.js matches a fresh build');
  } else fs.writeFileSync(file, text);
  if (missing.length) process.exit(2);
}
module.exports = { build, render, TIERS, CATALOG_VERSION };
