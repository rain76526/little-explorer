/* Level 1 of the finale ("whose gem is this?") hands its question maker to the shared entry (level-instances.js), as chapter 1 does: every time
   the level begins the six gems and the six villager cards are placed in a new order, never the same order twice in a row, and never so that
   the cards in the tray (as many as fit a row, in this order) stand right under their own gems (at most two do). The retry after three wrong answers keeps the question (the shared entry).
   Which villager gave which gem, and who he is (the picture of his card), is read from the chapters (gemId and npcId of chapter 1 to 6, in the order of the chapters).
   gen(seed, lastKey) is pure (no DOM, no save); the key names the order of the gems and the order of the cards.
   Classic script: window.LE.finaleInstances and require() in node. */
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var deps = node ? { inst: require('./level-instances.js'), stories: require('./stories.js'), levels: require('./levels-finale.js'), scenes: require('./scenes.js'), ch1: require('./ch1-gen.js') } : { inst: root.LE.levelInstances, stories: root.LE.stories, levels: root.LE.levelsFinale, scenes: root.LE.scenes, ch1: root.LE.ch1Gen };
  var api = factory(deps);
  if (node) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.finaleInstances = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (d) {
  'use strict';

  var LEVEL = 'cloudhouse.restore-star.L1';
  var CHAPTER_IDS = ['ch01', 'ch02', 'ch03', 'ch04', 'ch05', 'ch06'];   // the villagers of levels-finale CHAPTERS, in the same order

  function gemOf(i) { var c = d.stories.chapter(CHAPTER_IDS[i]); return c ? c.gemId : null; }
  // the picture of the card: the head of the one who gives that chapter's gem (the chapter's npcId; a chapter that changes its giver changes the card)
  function giverArt(i) { var c = d.stories.chapter(CHAPTER_IDS[i]); return c && c.npcId ? 'npc.' + c.npcId + '.head.talk' : null; }
  // the name on the card (what a screen reader says): the giver's own name from the scene of the chapter ('兔子跳跳'), not one word for all six
  function giverName(i) {
    var c = d.stories.chapter(CHAPTER_IDS[i]), sc = c && d.scenes && (d.scenes.get(c.area) || d.scenes.byNpc(c.npcId));
    return sc && sc.npc && sc.npc.name ? sc.npc.name : null;
  }
  function shuffle(r, list) { var o = list.slice(), i, j, t; for (i = o.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = o[i]; o[i] = o[j]; o[j] = t; } return o; }

  // gen(seed, lastKey) -> the level's own parts: items (the cards, in the order of the tray), slots (the gems, in the order of the row), answer, key
  function gen(seed, lastKey) {
    var base = d.levels.LEVELS.filter(function (l) { return l.levelId === LEVEL; })[0];
    var gems = [], k;
    for (k = 0; k < 6; k++) gems.push(gemOf(k));
    var slotOf = {}; base.slots.forEach(function (s) { slotOf[s.id] = s; });
    var itemOf = {}; base.items.forEach(function (it) { itemOf[it.id] = it; });
    var kinds = d.levels.CHAPTERS.slice();
    var r = d.ch1.rng(seed), gemOrder, kindOrder, key, tries = 0, same;
    do {
      gemOrder = shuffle(r, gems); kindOrder = shuffle(r, kinds);
      same = 0; gemOrder.forEach(function (g, i) { if (gems.indexOf(g) === kinds.indexOf(kindOrder[i])) same += 1; });   // a card right under its own gem
      key = gemOrder.join(',') + '|' + kindOrder.join(',');
      tries += 1;
    } while ((same > 2 || key === lastKey) && tries < 500);
    return {
      items: kindOrder.map(function (c) { var it = Object.assign({}, itemOf[c]), a = giverArt(kinds.indexOf(c)), nm = giverName(kinds.indexOf(c)); if (a) it.art = a; if (nm) it.label = nm; return it; }),
      slots: gemOrder.map(function (g) { return slotOf[g]; }),
      answer: [{ type: 'match', pairs: gems.map(function (g, i) { return { slot: g, kind: kinds[i] }; }) }],
      trayOrder: kindOrder.slice(),   // the tray keeps this order (round.js), so "under its own gem" is what the child sees
      key: key, tier: 1, seed: seed >>> 0
    };
  }

  d.inst.register(LEVEL, { make: function (tier, seed, last) { return gen(seed, last); } });

  return { gen: gen, LEVEL: LEVEL };
});
