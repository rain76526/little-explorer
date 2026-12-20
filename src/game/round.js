/* Round engine: the rules of one play of a level, without any screen. Pure: no DOM, no storage, no clock.

   Interaction model (phase 1, "slots"): candidates start on a tray; a tap on a candidate selects it
   AND says its name (the caller speaks result.speak), by putting it into a slot; a tap on a candidate
   that sits in a slot takes it back out. A slot has a capacity: a one-place slot swaps its candidate
   for the newly tapped one (changing your mind is free), a bigger slot says "enough" when it is full.
   Only complete() judges. Nothing before it can be wrong: select, change, take out, put back are free.
   The same wrong arrangement counts once per round. The third distinct wrong arrangement fails the round.

   A round is made from a fixed level description and a seed (the tray order is shuffled with it), so
   retrying with the same seed is the same level, the same rule, the same order. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { rewards: require('../domain/rewards.js') } : root.LE;
  var api = factory(deps.rewards);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.round = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (rewards) {
  'use strict';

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

  function shuffled(list, rng) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function isNonEmptyString(x) { return typeof x === 'string' && x !== ''; }

  // Throws on a level description that cannot be played, so a bad level fails in tests, not in a child's hands.
  function checkLevel(level) {
    if (!level || typeof level !== 'object') throw new Error('level missing');
    if (!isNonEmptyString(level.levelId)) throw new Error('levelId missing');
    var items = level.items, slots = level.slots, ans = level.answer;
    if (!Array.isArray(items) || !items.length) throw new Error('items missing');
    var ids = {};
    items.forEach(function (it) {
      if (!it || !isNonEmptyString(it.id) || !isNonEmptyString(it.kind)) throw new Error('bad item');
      if (ids[it.id]) throw new Error('duplicate item id ' + it.id);
      ids[it.id] = true;
    });
    if (!Array.isArray(slots) || !slots.length) throw new Error('slots missing');
    var sids = {};
    slots.forEach(function (s) {
      if (!s || !isNonEmptyString(s.id) || sids[s.id]) throw new Error('bad or duplicate slot');
      sids[s.id] = true;
      if (!Number.isInteger(s.capacity) || s.capacity < 1) throw new Error('slot capacity');
      if (!Number.isInteger(s.min) || s.min < 0 || s.min > s.capacity) throw new Error('slot min');
    });
    if (!ans || !sids[ans.slot]) throw new Error('answer slot');
    if (ans.type === 'count') {
      var cap = slots.filter(function (s) { return s.id === ans.slot; })[0].capacity;
      if (!Number.isInteger(ans.equals) || ans.equals < 0 || ans.equals > cap) throw new Error('answer count');
    } else if (ans.type === 'one-of') {
      if (!Array.isArray(ans.kinds) || !ans.kinds.length) throw new Error('answer kinds');
    } else throw new Error('answer type');
    return true;
  }

  // placement: { slotId: [item, ...] }. True when it satisfies the answer rule.
  function judge(level, placement) {
    var ans = level.answer, got = placement[ans.slot] || [];
    if (ans.type === 'count') {
      return got.length === ans.equals && (ans.kind === undefined || got.every(function (it) { return it.kind === ans.kind; }));
    }
    return got.length === 1 && ans.kinds.indexOf(got[0].kind) !== -1;
  }

  function createRound(level, opts) {
    checkLevel(level);
    opts = opts || {};
    var seed = Number.isInteger(opts.seed) ? opts.seed >>> 0 : Math.floor(Math.random() * 4294967296);
    var byId = {};
    level.items.forEach(function (it) { byId[it.id] = it; });
    var order = shuffled(level.items.map(function (it) { return it.id; }), mulberry32(seed));
    var slotItems = {};
    level.slots.forEach(function (s) { slotItems[s.id] = []; });
    var status = 'playing'; // 'playing' | 'won' | 'failed'
    var seen = {}; // wrong arrangement signature -> hint index shown for it
    var wrong = 0;
    var hints = (level.voice && level.voice.hints) || [];

    function slotOf(id) {
      for (var i = 0; i < level.slots.length; i++) if (slotItems[level.slots[i].id].indexOf(id) !== -1) return level.slots[i].id;
      return null;
    }
    function slotDef(id) { return level.slots.filter(function (s) { return s.id === id; })[0]; }
    function placement() {
      var p = {};
      level.slots.forEach(function (s) { p[s.id] = slotItems[s.id].map(function (id) { return byId[id]; }); });
      return p;
    }
    // What makes two wrong answers "the same". Counting levels: only what kind of thing is in the slot
    // (which apple does not matter). Choice levels: the item itself, because several wrong options may share a
    // kind (e.g. every wrong story option is kind 'other') yet are different mistakes.
    function signature() {
      var p = placement(), byItem = level.answer.type === 'one-of';
      return level.slots.map(function (s) { return s.id + ':' + p[s.id].map(function (it) { return byItem ? it.id : it.kind; }).sort().join(','); }).join(';');
    }
    function missing() {
      var need = 0;
      level.slots.forEach(function (s) { need += Math.max(0, s.min - slotItems[s.id].length); });
      return need;
    }
    function speakOf(it) { return it.voice ? [it.voice] : []; }

    function view() {
      var p = placement();
      var inSlot = {};
      level.slots.forEach(function (s) { slotItems[s.id].forEach(function (id) { inSlot[id] = true; }); });
      return {
        levelId: level.levelId,
        seed: seed,
        status: status,
        wrongCount: wrong,
        stars: Math.max(0, 3 - wrong),
        tray: order.filter(function (id) { return !inSlot[id]; }).map(function (id) { return byId[id]; }),
        slots: level.slots.map(function (s) { return { id: s.id, capacity: s.capacity, min: s.min, items: p[s.id] }; }),
        need: missing(),
        canComplete: status === 'playing' && missing() === 0
      };
    }

    // slotId is optional: the first slot with room, or the first one-place slot to swap.
    function tap(itemId, slotId) {
      if (status !== 'playing' || !byId[itemId]) return { action: 'ignored', speak: [] };
      var it = byId[itemId], at = slotOf(itemId);
      if (at !== null) {
        slotItems[at].splice(slotItems[at].indexOf(itemId), 1);
        return { action: 'removed', itemId: itemId, slotId: at, speak: speakOf(it) };
      }
      var target = null, swap = null;
      if (slotId !== undefined) {
        target = slotDef(slotId);
        if (!target) return { action: 'ignored', speak: [] };
      } else {
        for (var i = 0; i < level.slots.length && !target; i++) {
          var s = level.slots[i];
          if (slotItems[s.id].length < s.capacity) target = s;
        }
        if (!target) target = level.slots.filter(function (s) { return s.capacity === 1; })[0] || null;
      }
      if (!target) return { action: 'full', itemId: itemId, speak: ['common.full'] };
      if (slotItems[target.id].length >= target.capacity) {
        if (target.capacity !== 1) return { action: 'full', itemId: itemId, slotId: target.id, speak: ['common.full'] };
        swap = slotItems[target.id].shift();
      }
      slotItems[target.id].push(itemId);
      return { action: swap ? 'replaced' : 'placed', itemId: itemId, slotId: target.id, replacedId: swap || undefined, speak: speakOf(it) };
    }

    function complete() {
      if (status !== 'playing') return { outcome: 'ignored', speak: [] };
      var need = missing();
      if (need > 0) return { outcome: 'not-ready', need: need, speak: level.voice && level.voice.complete ? [level.voice.complete] : [] };
      if (judge(level, placement())) {
        status = 'won';
        return { outcome: 'correct', wrongCount: wrong, stars: rewards.roundStars(wrong), speak: level.voice && level.voice.correct ? [level.voice.correct] : [] };
      }
      var sig = signature();
      var repeated = Object.prototype.hasOwnProperty.call(seen, sig);
      if (!repeated) {
        wrong += 1;
        seen[sig] = Math.min(wrong, hints.length) - 1;
      }
      if (wrong >= rewards.MAX_WRONG) {
        status = 'failed';
        return { outcome: 'failed', wrongCount: wrong, speak: ['common.fail'] };
      }
      var h = seen[sig];
      return { outcome: 'wrong', repeated: repeated, wrongCount: wrong, hint: h, speak: h >= 0 && hints[h] ? [hints[h]] : [] };
    }

    return { seed: seed, levelId: level.levelId, view: view, tap: tap, complete: complete };
  }

  return { createRound: createRound, judge: judge, checkLevel: checkLevel, mulberry32: mulberry32 };
});
