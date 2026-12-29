/* Round engine: the rules of one play of a level, without any screen. Pure: no DOM, no storage, no clock.

   Interaction model (phase 1, "slots"): candidates start on a tray; a tap on a candidate selects it
   by putting it into a slot (silently: the child hears the question and the feedback, not the name of every picture she touches;
   a level whose pictures are the sound itself, e.g. a listening level, sets `speakItems: true` and the caller speaks result.speak); a tap on a candidate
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

  // The answer of a level is a list of clauses that must ALL hold (a single clause object is accepted too).
  //   count      { slot, equals, kind? }            the slot holds exactly `equals` items (all of `kind` when given)
  //   min-kind   { slot, kind, atLeast }            the slot holds at least `atLeast` items of that kind
  //   kind-count { slot, kind, equals }             the slot holds exactly `equals` items of that kind
  //   one-of     { slot, kinds:[...] }              the slot holds exactly one item and its kind is listed
  //   sequence   { slots:[...], expect:[kind...] }  slot i holds exactly one item of kind expect[i] (an exact order)
  //   match      { pairs:[{slot, kind}...] }        same as sequence, written pair by pair
  //   any-of     { slots:[...], solutions:[[kind|null,...],...] }   the slots (in that order) hold exactly one of the listed arrangements: a kind is one item of that kind,
  //                                                  null is an empty slot (a level with many right answers lists them all: the stage of chapter 6; the list is made by sea-view.js)
  // Items with the same kind are interchangeable; items that mean different things need different kinds.
  function clausesOf(level) {
    var a = level.answer;
    return Array.isArray(a) ? a : (a ? [a] : []);
  }

  // Throws on a level description that cannot be played, so a bad level fails in tests, not in a child's hands.
  function checkLevel(level) {
    if (!level || typeof level !== 'object') throw new Error('level missing');
    if (!isNonEmptyString(level.levelId)) throw new Error('levelId missing');
    var items = level.items, slots = level.slots;
    if (!Array.isArray(items) || !items.length) throw new Error('items missing');
    var ids = {};
    items.forEach(function (it) {
      if (!it || !isNonEmptyString(it.id) || !isNonEmptyString(it.kind)) throw new Error('bad item');
      if (ids[it.id]) throw new Error('duplicate item id ' + it.id);
      ids[it.id] = true;
    });
    if (!Array.isArray(slots) || !slots.length) throw new Error('slots missing');
    var sids = {}, def = {};
    slots.forEach(function (s) {
      if (!s || !isNonEmptyString(s.id) || sids[s.id]) throw new Error('bad or duplicate slot');
      sids[s.id] = true; def[s.id] = s;
      if (!Number.isInteger(s.capacity) || s.capacity < 1) throw new Error('slot capacity');
      if (!Number.isInteger(s.min) || s.min < 0 || s.min > s.capacity) throw new Error('slot min');
      if (s.accepts !== undefined && (!Array.isArray(s.accepts) || !s.accepts.length || !s.accepts.every(isNonEmptyString))) throw new Error('slot accepts');
    });
    var fixedCount = {};
    items.forEach(function (it) {
      if (it.fixedIn === undefined) return;
      if (!def[it.fixedIn]) throw new Error('fixedIn slot');
      fixedCount[it.fixedIn] = (fixedCount[it.fixedIn] || 0) + 1;
      if (fixedCount[it.fixedIn] > def[it.fixedIn].capacity) throw new Error('fixed items exceed capacity');
      if (!acceptsGroup(def[it.fixedIn], it)) throw new Error('fixed item not accepted by its slot');
    });
    if (level.minPlaced !== undefined) {
      var movableCount = items.filter(function (it) { return it.fixedIn === undefined; }).length;
      if (!Number.isInteger(level.minPlaced) || level.minPlaced < 0 || level.minPlaced > movableCount) throw new Error('minPlaced');
    }
    var clauses = clausesOf(level);
    if (!clauses.length) throw new Error('answer missing');
    clauses.forEach(function (c) {
      if (!c || typeof c !== 'object') throw new Error('answer clause');
      if (c.type === 'count') {
        if (!sids[c.slot]) throw new Error('answer slot');
        if (!Number.isInteger(c.equals) || c.equals < 0 || c.equals > def[c.slot].capacity) throw new Error('answer count');
      } else if (c.type === 'min-kind') {
        if (!sids[c.slot] || !isNonEmptyString(c.kind) || !Number.isInteger(c.atLeast) || c.atLeast < 0 || c.atLeast > def[c.slot].capacity) throw new Error('answer min-kind');
      } else if (c.type === 'kind-count') {
        if (!sids[c.slot] || !isNonEmptyString(c.kind) || !Number.isInteger(c.equals) || c.equals < 0 || c.equals > def[c.slot].capacity) throw new Error('answer kind-count');
      } else if (c.type === 'any-of') {
        if (!Array.isArray(c.slots) || !c.slots.length || !c.slots.every(function (s) { return sids[s]; })) throw new Error('answer any-of slots');
        if (!Array.isArray(c.solutions) || !c.solutions.length || !c.solutions.every(function (r) { return Array.isArray(r) && r.length === c.slots.length && r.every(function (k) { return k === null || isNonEmptyString(k); }); })) throw new Error('answer any-of solutions');
      } else if (c.type === 'one-of') {
        if (!sids[c.slot]) throw new Error('answer slot');
        if (!Array.isArray(c.kinds) || !c.kinds.length) throw new Error('answer kinds');
      } else if (c.type === 'sequence' || c.type === 'match') {
        var pairs = c.type === 'match' ? c.pairs : (Array.isArray(c.slots) && Array.isArray(c.expect) && c.slots.length === c.expect.length ? c.slots.map(function (sl, i) { return { slot: sl, kind: c.expect[i] }; }) : null);
        if (!Array.isArray(pairs) || !pairs.length) throw new Error('answer ' + c.type);
        pairs.forEach(function (pr) { if (!pr || !sids[pr.slot] || !isNonEmptyString(pr.kind)) throw new Error('answer ' + c.type + ' pair'); });
      } else throw new Error('answer type');
    });
    return true;
  }

  function acceptsGroup(slot, item) {
    return !slot.accepts || (item.group !== undefined && slot.accepts.indexOf(item.group) !== -1);
  }

  function clauseHolds(c, placement) {
    if (c.type === 'any-of') {
      return c.solutions.some(function (sol) {
        return c.slots.every(function (sl, i) { var g = placement[sl] || []; return sol[i] === null ? g.length === 0 : (g.length === 1 && g[0].kind === sol[i]); });
      });
    }
    var got = placement[c.slot] || [];
    if (c.type === 'count') {
      return got.length === c.equals && (c.kind === undefined || got.every(function (it) { return it.kind === c.kind; }));
    }
    if (c.type === 'kind-count') {
      return got.filter(function (it) { return it.kind === c.kind; }).length === c.equals;
    }
    if (c.type === 'min-kind') {
      return got.filter(function (it) { return it.kind === c.kind; }).length >= c.atLeast;
    }
    if (c.type === 'one-of') return got.length === 1 && c.kinds.indexOf(got[0].kind) !== -1;
    var pairs = c.type === 'match' ? c.pairs : c.slots.map(function (sl, i) { return { slot: sl, kind: c.expect[i] }; });
    return pairs.every(function (pr) { var g = placement[pr.slot] || []; return g.length === 1 && g[0].kind === pr.kind; });
  }

  // The one kind of mistake that decides the hint line: 'kind' (something of the wrong kind is there), else 'extra' (too many), else 'short'.
  function mistakeKind(targets) {
    if (targets.some(function (t) { return t.type === 'wrong-item'; })) return 'kind';
    if (targets.some(function (t) { return t.type === 'extra'; })) return 'extra';
    return 'short';
  }

  // Where a wrong answer went wrong, for the screen to mark. Looks only at the clauses that do not hold and only
  // reports what the child put there (wrongKind is the kind the child placed, never the kind that was wanted), so
  // the marks cannot give the answer away. Slots and items of clauses that hold are never mentioned.
  //   type  'wrong-item'  an item that does not belong where it is        (slotId, itemId, wrongKind)
  //         'extra'       an item beyond the number the clause allows      (slotId, itemId, wrongKind)
  //         'wrong-slot'  a slot that must be looked at again as a whole   (slotId)
  //         'short'       a slot that needs more, no number given          (slotId)
  function feedbackTargets(level, placement, hintId) {
    var out = [];
    function movable(list) { return list.filter(function (it) { return it.fixedIn === undefined; }); }
    function add(type, slotId, it) {
      var t = { type: type, slotId: slotId, hintId: hintId === undefined ? null : hintId };
      if (it) { t.itemId = it.id; t.wrongKind = it.kind; }
      out.push(t);
    }
    function surplus(slotId, list, equals) { list.slice(equals).forEach(function (it) { add('extra', slotId, it); }); }
    clausesOf(level).forEach(function (c) {
      if (clauseHolds(c, placement)) return;
      if (c.type === 'any-of') { add('wrong-slot', c.slots[0]); return; }   // (the stage never lets a wrong arrangement be handed in: the curtain is tried first)
      var got = placement[c.slot] || [];
      if (c.type === 'count') {
        var mine = movable(got);
        var right = c.kind === undefined ? mine : mine.filter(function (it) { return it.kind === c.kind; });
        if (c.kind !== undefined) mine.filter(function (it) { return it.kind !== c.kind; }).forEach(function (it) { add('wrong-item', c.slot, it); });
        var room = c.equals - (c.kind === undefined ? got.length - mine.length : got.filter(function (it) { return it.fixedIn !== undefined && it.kind === c.kind; }).length);   // the number already fixed in the slot counts too
        if (right.length > room) surplus(c.slot, right, Math.max(0, room));
        else if (right.length < room) add('short', c.slot);
      } else if (c.type === 'kind-count') {
        var same = movable(got).filter(function (it) { return it.kind === c.kind; });
        var roomK = c.equals - got.filter(function (it) { return it.fixedIn !== undefined && it.kind === c.kind; }).length;
        if (same.length > roomK) surplus(c.slot, same, Math.max(0, roomK));
        else add('short', c.slot);
      } else if (c.type === 'min-kind') {
        add('short', c.slot);
      } else if (c.type === 'one-of') {
        if (got.length === 1) add('wrong-item', c.slot, got[0]); else add('wrong-slot', c.slot);
      } else {
        var pairs = c.type === 'match' ? c.pairs : c.slots.map(function (sl, i) { return { slot: sl, kind: c.expect[i] }; });
        pairs.forEach(function (pr) {
          var g = placement[pr.slot] || [];
          if (g.length === 1 && g[0].kind === pr.kind) return;
          if (g.length === 1) add('wrong-item', pr.slot, g[0]); else add('wrong-slot', pr.slot);
        });
      }
    });
    return out;
  }

  // placement: { slotId: [item, ...] }. True when every clause of the answer holds.
  function judge(level, placement) {
    return clausesOf(level).every(function (c) { return clauseHolds(c, placement); });
  }

  function createRound(level, opts) {
    checkLevel(level);
    opts = opts || {};
    var seed = Number.isInteger(opts.seed) ? opts.seed >>> 0 : Math.floor(Math.random() * 4294967296);
    var byId = {};
    level.items.forEach(function (it) { byId[it.id] = it; });
    var slotDef = {};
    level.slots.forEach(function (s) { slotDef[s.id] = s; });
    var movable = level.items.filter(function (it) { return it.fixedIn === undefined; });
    var order = shuffled(movable.map(function (it) { return it.id; }), mulberry32(seed));
    // level.trayNeverSolved: a level of putting cards in order never starts with the cards already lying in the right order
    if (level.trayNeverSolved && order.length > 1) {
      var seqAnswer = (level.answer || []).filter(function (c) { return c.type === 'sequence'; })[0];
      if (seqAnswer) {
        var kindOf = function (id) { return byId[id].kind; };
        var sameAsAnswer = function () { return order.length === seqAnswer.expect.length && order.every(function (id, i) { return kindOf(id) === seqAnswer.expect[i]; }); };
        for (var guard = 0; guard < order.length && sameAsAnswer(); guard++) order.push(order.shift());
      }
    }
    var slotItems = {};
    level.slots.forEach(function (s) { slotItems[s.id] = []; });
    // fixed items sit in their slot from the start, count toward its capacity and the answer, and cannot be moved
    level.items.forEach(function (it) { if (it.fixedIn !== undefined) slotItems[it.fixedIn].push(it.id); });
    // level.startIn { itemId: slotId }: these items start in that slot (not fixed: the child can take them out and put them elsewhere)
    var startIn = level.startIn || {};
    Object.keys(startIn).forEach(function (id) { if (byId[id] && slotDef[startIn[id]] && slotItems[startIn[id]].length < slotDef[startIn[id]].capacity) slotItems[startIn[id]].push(id); });
    var status = 'playing'; // 'playing' | 'won' | 'failed'
    // level.gate: the green tick needs one more thing than the places being filled - a try that the page makes (the curtain of the stage: the page calls openGate(true) when the
    // try showed the arrangement is right, openGate(false) when something moved). A level without a gate is never held by it.
    var gateOpen = !level.gate;
    var seen = {}; // wrong arrangement signature -> hint index shown for it
    var wrong = 0;
    var hints = (level.voice && level.voice.hints) || [];

    function isFixed(id) { return byId[id].fixedIn !== undefined; }
    function slotOf(id) {
      for (var i = 0; i < level.slots.length; i++) if (slotItems[level.slots[i].id].indexOf(id) !== -1) return level.slots[i].id;
      return null;
    }
    function placement() {
      var p = {};
      level.slots.forEach(function (s) { p[s.id] = slotItems[s.id].map(function (id) { return byId[id]; }); });
      return p;
    }
    // What makes two wrong answers "the same": per slot, the kinds it holds (sorted), so which apple or which of
    // two identical green gems does not matter, but a different kind in a different slot does.
    function signature() {
      var p = placement();
      return level.slots.map(function (s) { return s.id + ':' + p[s.id].map(function (it) { return it.kind; }).sort().join(','); }).join(';');
    }
    function missing() {
      var need = 0;
      level.slots.forEach(function (s) { need += Math.max(0, s.min - slotItems[s.id].length); });
      // minPlaced: counting levels let the child press done with too few or too many; only an empty table is not ready
      if (level.minPlaced) {
        var placed = 0;
        level.slots.forEach(function (s) { slotItems[s.id].forEach(function (id) { if (!isFixed(id)) placed += 1; }); });
        need = Math.max(need, level.minPlaced - placed);
      }
      // level.ready { moved, kind, atLeast }: done is ready only after that many of the startIn items left their start slot and `atLeast` items of `kind` are in some slot
      // (the answer is not checked here: a wrong arrangement still gets its hint)
      if (level.ready) {
        var left = Object.keys(startIn).filter(function (id) { return slotItems[startIn[id]].indexOf(id) === -1; }).length;
        need += Math.max(0, (level.ready.moved || 0) - left);
        if (level.ready.kind) {
          var have = 0;
          level.slots.forEach(function (s) { slotItems[s.id].forEach(function (id) { if (byId[id].kind === level.ready.kind) have += 1; }); });
          need += Math.max(0, (level.ready.atLeast || 1) - have);
        }
      }
      return need;
    }
    // the name of a touched picture is said only on a level that asks for it (`speakItems`): a tap that says "apple, apple, banana" all the time is noise
    function speakOf(it) { return level.speakItems && it.voice ? [it.voice] : []; }
    function removable(id) { return !isFixed(id) && slotOf(id) !== null; }
    function room(s) { return slotItems[s.id].length < s.capacity; }
    // slots that could take this item (accepts it, not blocked by fixed items), in level order
    function targetsFor(itemId) {
      var it = byId[itemId];
      if (!it || isFixed(itemId)) return [];
      return level.slots.filter(function (s) {
        if (!acceptsGroup(s, it)) return false;
        if (slotItems[s.id].indexOf(itemId) !== -1) return false;
        if (room(s)) return true;
        return s.capacity === 1 && !isFixed(slotItems[s.id][0]);
      }).map(function (s) { return s.id; });
    }

    // the slots that take this kind of thing at all, full or not: how a level is played (pick it up first, or it goes by itself) must not change
    // while it is played, so that is decided from this and not from which slot has room just now
    function acceptingSlots(itemId) {
      var it = byId[itemId];
      if (!it || isFixed(itemId)) return [];
      return level.slots.filter(function (s) { return acceptsGroup(s, it); }).map(function (s) { return s.id; });
    }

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
        slots: level.slots.map(function (s) {
          return { id: s.id, capacity: s.capacity, min: s.min, items: p[s.id], fixed: p[s.id].map(function (it) { return it.fixedIn !== undefined; }) };
        }),
        need: missing(),
        gate: level.gate ? (gateOpen ? 'open' : 'closed') : null,
        canComplete: status === 'playing' && missing() === 0 && gateOpen
      };
    }

    function place(itemId, slotId) {
      var it = byId[itemId], target = slotDef[slotId];
      if (status !== 'playing' || !it || !target) return { action: 'ignored', speak: [] };
      if (isFixed(itemId)) return { action: 'ignored', speak: [] };
      if (!acceptsGroup(target, it)) return { action: 'rejected', itemId: itemId, slotId: slotId, speak: [] };
      var from = slotOf(itemId);
      if (from === slotId) return { action: 'ignored', speak: [] };
      if (!room(target)) {
        if (target.capacity !== 1 || isFixed(slotItems[slotId][0])) {
          return { action: 'full', itemId: itemId, slotId: slotId, speak: target.capacity !== 1 ? ['common.full'] : [] };
        }
        gateOpen = !level.gate;   // (anything moved: the try has to be made again)
        var other = slotItems[slotId][0], otherItem = byId[other];
        slotItems[slotId].length = 0;
        if (from !== null) slotItems[from].splice(slotItems[from].indexOf(itemId), 1);
        slotItems[slotId].push(itemId);
        // the displaced item takes the place the moved one left, when that place wants it; otherwise it goes back to the tray
        var back = from !== null && acceptsGroup(slotDef[from], otherItem) && room(slotDef[from]);
        if (back) slotItems[from].push(other);
        return { action: from !== null && back ? 'swapped' : 'replaced', itemId: itemId, slotId: slotId, replacedId: other, speak: speakOf(it) };
      }
      gateOpen = !level.gate;
      if (from !== null) slotItems[from].splice(slotItems[from].indexOf(itemId), 1);
      slotItems[slotId].push(itemId);
      return { action: from !== null ? 'moved' : 'placed', itemId: itemId, slotId: slotId, speak: speakOf(it) };
    }

    // tap: an item on the tray goes to the first slot that takes it (or slotId when given); an item that is
    // already in a slot is taken out. The caller uses place() when the player chooses the target slot.
    function tap(itemId, slotId) {
      if (status !== 'playing' || !byId[itemId]) return { action: 'ignored', speak: [] };
      var it = byId[itemId], at = slotOf(itemId);
      if (isFixed(itemId)) return { action: 'ignored', speak: [] };
      if (at !== null) {
        gateOpen = !level.gate;
        slotItems[at].splice(slotItems[at].indexOf(itemId), 1);
        return { action: 'removed', itemId: itemId, slotId: at, speak: speakOf(it) };
      }
      if (slotId !== undefined) {
        if (!slotDef[slotId]) return { action: 'ignored', speak: [] };
        return place(itemId, slotId);
      }
      var cand = level.slots.filter(function (s) { return acceptsGroup(s, it); });
      var target = cand.filter(room)[0] || cand.filter(function (s) { return s.capacity === 1 && !isFixed(slotItems[s.id][0]); })[0] || null;
      if (!target) return { action: 'full', itemId: itemId, speak: cand.length ? ['common.full'] : [] };
      return place(itemId, target.id);
    }

    function complete() {
      if (status !== 'playing') return { outcome: 'ignored', speak: [] };
      var need = missing();
      if (need > 0 || !gateOpen) return { outcome: 'not-ready', need: need, speak: level.voice && level.voice.complete ? [level.voice.complete] : [] };
      if (judge(level, placement())) {
        status = 'won';
        return { outcome: 'correct', wrongCount: wrong, stars: rewards.roundStars(wrong), speak: [level.voice && level.voice.correct ? level.voice.correct : 'common.correct'] };
      }
      var sig = signature();
      var repeated = Object.prototype.hasOwnProperty.call(seen, sig);
      if (!repeated) {
        wrong += 1;
        seen[sig] = Math.min(wrong, hints.length) - 1;
      }
      if (wrong >= rewards.MAX_WRONG) {
        status = 'failed';
        return { outcome: 'failed', wrongCount: wrong, newWrong: !repeated, speak: ['common.fail'] };
      }
      var h = seen[sig];
      var hintId = h >= 0 && hints[h] ? hints[h] : null;
      var by = level.voice && level.voice.hintsBy;
      if (by) {   // the line depends on WHERE it went wrong (not on how many wrong answers came before); a kind with no line says nothing
        var cat = mistakeKind(feedbackTargets(level, placement()));
        hintId = by[cat] || null;
        if (by.foreign) {   // something that is not of the question's world (a leaf in the fruit basket) is said first, whatever the numbers
          var pl = placement();
          if (Object.keys(pl).some(function (k) { return pl[k].some(function (it) { return it.kind === 'leaf'; }); })) hintId = by.foreign;
        }
      }
      return { outcome: 'wrong', repeated: repeated, newWrong: !repeated, wrongCount: wrong, hint: h, hintId: hintId, speak: hintId ? [hintId] : [], feedbackTargets: feedbackTargets(level, placement(), hintId) };
    }

    function openGate(open) { if (level.gate && status === 'playing') gateOpen = !!open; return gateOpen; }

    return { seed: seed, levelId: level.levelId, view: view, openGate: openGate, tap: tap, place: place, targetsFor: targetsFor, acceptingSlots: acceptingSlots, complete: complete };
  }

  return { createRound: createRound, judge: judge, feedbackTargets: feedbackTargets, checkLevel: checkLevel, clausesOf: clausesOf, mulberry32: mulberry32 };
});
