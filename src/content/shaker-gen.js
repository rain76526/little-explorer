/* Chapter 6, level 2 (修沙鈴): the materials, what each one sounds like, and the questions. make(tier, seed, lastKey) -> a question (four materials, what the
   shaker(s) must sound like, every right answer), never the one asked last; the same seed always gives the same question. Every question is proved here: it has a right
   answer, and a child who puts anything anywhere gets it right at most 67 % of the time on tier 1 and 50 % on tiers 2 and 3 (counted over every way to fill the
   shakers, not estimated).
   The six materials: rice and beans sound soft, pebbles and shells sound loud, feathers and cotton make no sound.
     tier 1: one shaker, any sound will do. The four are two that sound and the feather and the cotton (only two materials are silent: with three that sound a
             child would get 75 % right by chance).
     tier 2: one shaker that has to sound soft (the little moon) or loud (the big sun); one or two of the four are what is wanted.
     tier 3: two shakers, one soft and one loud; each material goes into one shaker only; the four hold at least one soft and one loud material.
   Classic script: window.LE.shakerGen and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.shakerGen = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var MATS = ['mat-rice', 'mat-bean', 'mat-stone', 'mat-shell', 'mat-feather', 'mat-cotton'];
  var LEVEL = { 'mat-rice': 'soft', 'mat-bean': 'soft', 'mat-stone': 'loud', 'mat-shell': 'loud', 'mat-feather': 'none', 'mat-cotton': 'none' };
  var LABEL = { 'mat-rice': '米粒', 'mat-bean': '豆子', 'mat-stone': '小石頭', 'mat-shell': '貝殼', 'mat-feather': '羽毛', 'mat-cotton': '棉花' };
  var LIMIT = { 1: 0.67, 2: 0.5, 3: 0.5 };   // the most a child who puts anything anywhere may get right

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

  function levelOf(kind) { return LEVEL[kind] || 'none'; }
  // does a material do what a shaker wants ('any': a sound; 'soft' / 'loud': that sound)
  function fits(want, kind) { return want === 'any' ? levelOf(kind) !== 'none' : levelOf(kind) === want; }

  // every way to fill the shakers (a material goes into one shaker only): lists of kinds, one per shaker
  function fillings(kinds, n) {
    var out = [];
    (function go(cur) {
      if (cur.length === n) { out.push(cur.slice()); return; }
      kinds.forEach(function (k) { if (cur.indexOf(k) === -1) { cur.push(k); go(cur); cur.pop(); } });
    })([]);
    return out;
  }
  function rightFilling(wants, fill) { return wants.every(function (w, i) { return fits(w, fill[i]); }); }
  function solutions(q) { return fillings(q.mats, q.wants.length).filter(function (f) { return rightFilling(q.wants, f); }); }
  function randomSuccess(q) {
    var all = fillings(q.mats, q.wants.length), ok = all.filter(function (f) { return rightFilling(q.wants, f); }).length;
    return { ok: ok, total: all.length, rate: all.length ? ok / all.length : 0 };
  }
  function count(list, level) { return list.filter(function (k) { return levelOf(k) === level; }).length; }

  // the four materials and the wants of a tier, drawn at random (not yet checked)
  function draw(tier, rng) {
    var sounding = MATS.filter(function (k) { return levelOf(k) !== 'none'; });
    if (tier === 1) {
      var two = shuffle(rng, sounding).slice(0, 2);
      return { wants: ['any'], mats: shuffle(rng, two.concat(['mat-feather', 'mat-cotton'])) };
    }
    var mats = shuffle(rng, MATS).slice(0, 4);
    if (tier === 2) return { wants: [pick(rng, ['soft', 'loud'])], mats: mats };
    return { wants: rng() < 0.5 ? ['soft', 'loud'] : ['loud', 'soft'], mats: mats };
  }
  function keyOf(tier, q) { return 't' + tier + ':' + q.wants.join('+') + ':' + q.mats.join(','); }   // the order of the cards counts: it is what the child sees
  function sound(tier, q) {
    var s = solutions(q);
    if (!s.length) return null;
    var r = randomSuccess(q);
    if (r.rate > LIMIT[tier] + 1e-9) return null;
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
    if (!ok) throw new Error('no sound shaker for tier ' + tier);
    var items = q.mats.map(function (k) { return { id: k, kind: k, glyph: '⭐', label: LABEL[k] }; });
    var slots = q.wants.map(function (w, i) { return { id: 'shaker-' + (i + 1), capacity: 1, min: 0, label: w === 'soft' ? '小小聲的沙鈴' : w === 'loud' ? '大聲的沙鈴' : '沙鈴' }; });
    return {
      key: key, tier: tier, seed: seed >>> 0,
      items: items, slots: slots,
      answer: [{ type: 'any-of', slots: slots.map(function (s) { return s.id; }), solutions: ok.solutions }],
      minPlaced: slots.length, gate: 'shake',
      shaker: { wants: q.wants.slice(), mats: q.mats.slice() },
      proof: { solutions: ok.solutions.length, randomRate: ok.success.rate }
    };
  }

  // every question's content (the four materials as a set, and what is wanted), for the tests: how many different ones there are
  function contents(tier) {
    var out = {};
    var wantsOf = tier === 1 ? [['any']] : tier === 2 ? [['soft'], ['loud']] : [['soft', 'loud'], ['loud', 'soft']];
    (function sets(start, cur) {
      if (cur.length === 4) {
        wantsOf.forEach(function (w) {
          var q = { wants: w, mats: cur.slice() };
          if (tier === 1 && !(cur.indexOf('mat-feather') >= 0 && cur.indexOf('mat-cotton') >= 0)) return;
          if (tier === 3 && !(count(cur, 'soft') >= 1 && count(cur, 'loud') >= 1)) return;
          if (sound(tier, q)) out[w.join('+') + ':' + cur.slice().sort().join(',')] = 1;
        });
        return;
      }
      for (var i = start; i < MATS.length; i++) { cur.push(MATS[i]); sets(i + 1, cur); cur.pop(); }
    })(0, []);
    return Object.keys(out);
  }

  return { MATS: MATS, LEVEL: LEVEL, LABEL: LABEL, LIMIT: LIMIT, levelOf: levelOf, fits: fits, fillings: fillings, solutions: solutions, randomSuccess: randomSuccess, make: make, keyOf: keyOf, contents: contents };
});
