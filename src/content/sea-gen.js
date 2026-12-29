/* Chapter 6, level 1 (佈置舞台): the questions. make(tier, seed, lastKey) -> a question (the stage: 波波's column, the frogs' columns, the things; the six places; every
   right arrangement), never the one asked last; the same seed always gives the same question. Every question is proved here: it has a right arrangement, it is
   not "anything goes" (what a child who drops the things anywhere gets right: tier 1 at most 67 %, tiers 2 and 3 at most 50 %), and the number of tall things,
   frogs and cells is the tier's.
     tier 1: three things (two tall, one short), one frog.
     tier 2: four things (two tall, two short), two frogs that look through two different front cells, 波波 on any column.
     tier 3: the speaker takes one cell of the back row for good (it is tall); three tall things and one or two short ones to place; two or three frogs.
   Classic script: window.LE.seaGen and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { view: require('./sea-view.js') } : { view: root.LE.seaView };
  var api = factory(deps.view);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.seaGen = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (V) {
  'use strict';

  var LABEL = { tree: '大樹', flag: '旗子', lamp: '燈', flower: '花', shell: '貝殼', speaker: '音箱' };
  var TALL_MOVABLE = ['tree', 'flag', 'lamp'], SHORT = ['flower', 'shell'];
  var LIMIT = { 1: 0.67, 2: 0.5, 3: 0.5 };   // the most a child who drops everything anywhere may get right

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(rng, list) { return list[Math.floor(rng() * list.length)]; }
  function shuffle(rng, list) { var a = list.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function subsetOf(rng, list, n) { return shuffle(rng, list).slice(0, n); }
  function frogSets(n) {
    var all = [[0], [1], [2], [0, 1], [0, 2], [1, 2], [0, 1, 2]];
    return all.filter(function (f) { return f.length === n; });
  }

  // the stage of a tier, drawn at random (not yet checked)
  function draw(tier, rng) {
    var q = { frogs: null, bobo: pick(rng, [0, 1, 2]), movable: null, fixed: {} };
    if (tier === 1) {
      q.movable = subsetOf(rng, TALL_MOVABLE, 2).concat(subsetOf(rng, SHORT, 1));
      q.frogs = pick(rng, frogSets(1));
    } else if (tier === 2) {
      q.movable = subsetOf(rng, TALL_MOVABLE, 2).concat(SHORT.slice());
      q.frogs = pick(rng, frogSets(2));
    } else {
      q.movable = TALL_MOVABLE.slice().concat(subsetOf(rng, SHORT, 1 + Math.floor(rng() * 2)));
      q.fixed[pick(rng, V.BACK)] = 'speaker';
      q.frogs = pick(rng, frogSets(2 + Math.floor(rng() * 2)));
    }
    q.movable = shuffle(rng, q.movable);
    return q;
  }
  function keyOf(tier, q) {
    return 't' + tier + ':b' + q.bobo + ':f' + q.frogs.join('') + ':' + q.movable.slice().sort().join('+') + ':' + Object.keys(q.fixed).sort().map(function (c) { return c + '=' + q.fixed[c]; }).join(',');
  }
  // sound = has a right arrangement, is not "anything goes", and every front cell that a frog looks through is a different one when there are two frogs
  function sound(tier, q) {
    var s = V.solutions(q);
    if (!s.length) return null;
    var r = V.randomSuccess(q);
    if (r.rate > LIMIT[tier] + 1e-9) return null;
    if (tier >= 2) { var cols = V.blockedColumns(q.frogs, q.bobo); if (new Set(cols).size < 2) return null; }
    return { solutions: s, success: r };
  }

  function make(tier, seed, lastKey) {
    tier = tier === 2 || tier === 3 ? tier : 1;
    var rng = mulberry32(seed), q = null, ok = null, key = null;
    for (var n = 0; n < 500; n++) {
      q = draw(tier, rng); key = keyOf(tier, q);
      if (key === lastKey) continue;
      ok = sound(tier, q);
      if (ok) break;
    }
    if (!ok) throw new Error('no sound stage for tier ' + tier);
    var items = q.movable.map(function (k) { return { id: k, kind: k, glyph: '⭐', label: LABEL[k] }; });
    Object.keys(q.fixed).forEach(function (c) { items.push({ id: q.fixed[c], kind: q.fixed[c], glyph: '⭐', label: LABEL[q.fixed[c]], fixedIn: c }); });
    var slots = V.CELLS.map(function (c) { return { id: c, capacity: 1, min: 0, label: (c[0] === 'b' ? '後排第' : '前排第') + c[1] + '格' }; });
    return {
      key: key, tier: tier, seed: seed >>> 0,
      items: items, slots: slots,
      answer: [{ type: 'any-of', slots: V.CELLS.slice(), solutions: ok.solutions }],
      minPlaced: q.movable.length, gate: 'curtain',
      stage: { bobo: q.bobo, frogs: q.frogs.slice(), fixed: Object.assign({}, q.fixed), movable: q.movable.slice() },
      proof: { solutions: ok.solutions.length, randomRate: ok.success.rate }
    };
  }

  return { make: make, LIMIT: LIMIT, LABEL: LABEL, keyOf: keyOf };
});
