/* My home (LEVEL-SPEC-20.md section 4): six positions, three styles each, 18 pieces of furniture, 96 coins in all.
   Pure: every function returns a new state and never mutates its input, never touches the browser.
   Rules in one place:
   - tap on a piece that is placed: it goes back (free, no refund); the wall goes back to the free default wall;
   - tap on a piece that is owned: it replaces what stands in its position (free);
   - tap on a piece that is not owned: pay the whole price and place it at once, or change nothing (not enough coins).
   Save: owned ids stay in `furniture`, the piece standing in each position in `placements` (position -> id).
   Ids this file does not know (the four V0.1 emoji pieces, anything a newer version added) are kept as they are,
   never drawn and never touched. Classic script: window.LE.home and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { tasks: require('./tasks.js') } : root.LE;
  var api = factory(deps.tasks);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.home = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (tasks) {
  'use strict';

  var SLOTS = Object.freeze([
    { id: 'rug', name: '地毯' }, { id: 'table', name: '桌子' }, { id: 'chair', name: '椅子' },
    { id: 'lamp', name: '燈' }, { id: 'plant', name: '盆栽' }, { id: 'wall', name: '獎狀牆' }
  ]);

  function p(id, slot, name, glyph, price) { return Object.freeze({ id: id, slot: slot, name: name, glyph: glyph, price: price }); }
  var CATALOG = Object.freeze([
    p('rug.rainbow', 'rug', '彩虹地毯', '🌈', 3), p('rug.star', 'rug', '星星地毯', '⭐', 6), p('rug.cloud', 'rug', '雲朵地毯', '☁️', 9),
    p('table.wood', 'table', '木頭桌', 'svg:table-wood', 4), p('table.round', 'table', '圓桌', '⚪', 7), p('table.picnic', 'table', '野餐桌', 'svg:basket', 10),
    p('chair.red', 'chair', '紅椅', 'svg:chair-red', 3), p('chair.blue', 'chair', '藍椅', 'svg:chair-blue', 5), p('chair.yellow', 'chair', '黃椅', 'svg:chair-yellow', 7),
    p('lamp.sun', 'lamp', '太陽燈', '🌞', 2), p('lamp.moon', 'lamp', '月亮燈', '🌙', 4), p('lamp.star', 'lamp', '星星燈', '🌟', 6),
    p('plant.sprout', 'plant', '小芽', '🌱', 2), p('plant.sunflower', 'plant', '向日葵', '🌻', 4), p('plant.flower', 'plant', '彩花', '💐', 6),
    p('wall.wood', 'wall', '木框牆', '🖼️', 4), p('wall.rainbow', 'wall', '彩虹框牆', '🌈', 6), p('wall.star', 'wall', '星星框牆', '✨', 8)
  ]);
  // The free wall every home has; buying a wall only changes its style.
  var DEFAULT_WALL = Object.freeze({ id: 'wall.default', slot: 'wall', name: '白牆', glyph: '⬜', price: 0 });

  var byId = Object.create(null);
  CATALOG.forEach(function (c) { byId[c.id] = c; });
  byId[DEFAULT_WALL.id] = DEFAULT_WALL;
  var slotIds = SLOTS.map(function (s) { return s.id; });

  function get(id) { return typeof id === 'string' && byId[id] ? byId[id] : null; }
  function isKnown(id) { return get(id) !== null; }
  function isSlot(id) { return slotIds.indexOf(id) !== -1; }
  function owns(state, id) { return id === DEFAULT_WALL.id || state.furniture.indexOf(id) !== -1; }
  function totalPrice() { return CATALOG.reduce(function (n, c) { return n + c.price; }, 0); }

  // The piece standing in a position, or null for an empty one. A placement that does not make sense (unknown
  // id, wrong position, not owned) counts as empty here and is left alone in the save.
  function standing(state, slot) {
    var id = state.placements ? state.placements[slot] : undefined;
    var c = get(id);
    if (c && c.slot === slot && owns(state, id)) return c;
    return slot === 'wall' ? DEFAULT_WALL : null;
  }

  function withPlacement(state, slot, id) {
    var pl = Object.assign({}, state.placements || {});
    if (id === null) delete pl[slot]; else pl[slot] = id;
    return pl;
  }

  // What one tap does. Returns { ok, action, state, reason }.
  // action: 'bought' (paid and placed) | 'placed' | 'recalled' | 'none'; reason when ok is false:
  // 'unknown' | 'insufficient' | 'default-wall'.
  function tap(state, id) {
    var c = get(id);
    if (!c) return { ok: false, action: 'none', state: state, reason: 'unknown' };
    if (id === DEFAULT_WALL.id) {
      var w = standing(state, 'wall');
      if (w.id === DEFAULT_WALL.id) return { ok: false, action: 'none', state: state, reason: 'default-wall' };
      return { ok: true, action: 'recalled', reason: null, state: Object.assign({}, state, { placements: withPlacement(state, 'wall', null) }) };
    }
    var now = standing(state, c.slot);
    if (now && now.id === id) {
      return { ok: true, action: 'recalled', reason: null, state: Object.assign({}, state, { placements: withPlacement(state, c.slot, null) }) };
    }
    if (owns(state, id)) {
      return { ok: true, action: 'placed', reason: null, state: Object.assign({}, state, { placements: withPlacement(state, c.slot, id) }) };
    }
    if (state.coins < c.price) return { ok: false, action: 'none', state: state, reason: 'insufficient' };
    return {
      ok: true, action: 'bought', reason: null,
      state: Object.assign({}, state, {
        coins: state.coins - c.price,
        furniture: state.furniture.concat([id]),
        placements: withPlacement(state, c.slot, id)
      })
    };
  }

  // Everything the page draws: per position its three styles with status, plus what stands there.
  function view(state) {
    return SLOTS.map(function (s) {
      var now = standing(state, s.id);
      var styles = CATALOG.filter(function (c) { return c.slot === s.id; }).map(function (c) {
        return { id: c.id, name: c.name, glyph: c.glyph, price: c.price, owned: owns(state, c.id), placed: !!now && now.id === c.id, affordable: state.coins >= c.price };
      });
      return { id: s.id, name: s.name, standing: now, styles: styles };
    });
  }

  // Fixed places, in this order: the five old tasks (the old three areas, in task order), then the six mainline tasks (chapters 2 to 6 and the
  // finale). The old five never move or disappear; a mainline place shows up once tasks.js knows its task. A place is filled when that
  // task has its certificate.
  var MAINLINE_TASKS = Object.freeze(['story.forest.return-home', 'story.storyhouse.complete-stories', 'story.garden.help-friends', 'story.farm.care-life', 'sea.concert', 'cloudhouse.restore-star']);
  // A mainline place appears only when its chapter is released (the page asks the story flow) or the child already holds that certificate;
  // `isReleased(taskId)` can be given (tests, other callers). A chapter that is not released leaves the wall as it was.
  function releasedEntry(match) {
    var L = typeof globalThis !== 'undefined' ? globalThis.LE : null;
    if (!L || !L.stories || !L.storyFlow || typeof L.stories.mainline !== 'function') return false;
    var e = L.stories.mainline().filter(match)[0];
    return !!e && !!L.storyFlow.released(e);
  }
  function taskReleased(taskId) { return releasedEntry(function (e) { return e.taskId === taskId; }); }
  function areaReleased(area) { return releasedEntry(function (e) { return e.area === area; }); }
  // An old task that a released chapter replaces (story-flow.legacyHidden) can no longer be earned: a child who never got its certificate is not shown an empty
  // place for it; a child who got it sees it as before. So a new player sees only the places they can still fill, and an old save at most five old + six chapter places.
  function hiddenOld(taskId) {
    var L = typeof globalThis !== 'undefined' ? globalThis.LE : null;
    var f = L && L.storyFlow && L.storyFlow.legacyHidden;
    return typeof f === 'function' ? !!f(taskId) : false;
  }
  function wallCertificates(state, isReleased, isHidden) {
    var got = {};
    (state.certificates || []).forEach(function (c) { got[c.taskId] = c; });
    var hid = typeof isHidden === 'function' ? isHidden : hiddenOld;
    var old = tasks.LEGACY_DEFINITIONS.filter(function (d) { return !!got[d.id] || !hid(d.id); }), rel = typeof isReleased === 'function' ? isReleased : taskReleased;
    // Chapter 6 is one place on the wall: the sea concert. A child who earned the certificate of the old chapter 6 (my home) has that place filled too
    // (it was the same chapter), and the wall never grows a twelfth cell.
    var LEGACY_OF = { 'sea.concert': 'home.make-together' };
    var fresh = MAINLINE_TASKS.map(function (id) { return tasks.getDefinition(id); }).filter(function (d) {
      if (d === null) return false;
      var l = LEGACY_OF[d.id];
      return !!got[d.id] || (!!l && !!got[l]) || rel(d.id) || (!!l && rel(l));
    });
    return old.concat(fresh).map(function (d) { var l = LEGACY_OF[d.id]; return { taskId: d.id, title: d.title, filled: !!got[d.id] || (!!l && !!got[l]) }; });
  }

  // Placements the save may hold: any position name and any id are allowed (unknown ones are kept, not drawn),
  // but a known piece under a known position must be that position's own piece and must be owned.
  function placementsConsistent(placements, furniture) {
    return Object.keys(placements).every(function (slot) {
      var c = get(placements[slot]);
      if (!isSlot(slot) || !c) return true;
      return c.slot === slot && (c.id === DEFAULT_WALL.id || furniture.indexOf(c.id) !== -1);
    });
  }

  return {
    SLOTS: SLOTS, CATALOG: CATALOG, DEFAULT_WALL: DEFAULT_WALL, get: get, isKnown: isKnown, owns: owns,
    MAINLINE_TASKS: MAINLINE_TASKS, taskReleased: taskReleased, areaReleased: areaReleased, totalPrice: totalPrice, standing: standing, tap: tap, view: view, wallCertificates: wallCertificates,
    placementsConsistent: placementsConsistent
  };
});
