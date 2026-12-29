/* Which real picture (assets/art, listed in the manifest) stands for which thing on a task screen. The content files keep
   their emoji / svg: glyphs (they are the fallback and the voice/labels do not change); this table only says "for this item
   of this level, use that picture". artFor(levelId, role, thing) returns a picture id, or null (then the old drawing stays).
   role: 'item' | 'slot' | 'group' | 'block' | 'glyph'; thing: the item / slot / group / block object (id, kind, glyph) or a glyph string.
   Classic script: window.LE.artMap and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.artMap = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var C = 'card.';
  // story tasks: item ids (the same id means the same picture in every level of that task)
  var ITEMS = {
    'wash-hands': { water: 'tap-on', sleeve: 'sleeves-up', wet: 'hands-wet', soap: 'wash', rinse: 'rinse', rinse2: 'rinse', off: 'tap-off', dry: 'towel', bread: 'bread', sit: 'sit-down' },
    'help-friend': {
      's1-laugh': 'laugh-at', 's1-run': 'run-away', 's1-ask': 'ask-ok', 's1-grab': 'toy',
      's2-teacher': 'adult-help', 's2-laugh': 'laugh-at', 's2-far': 'run-far', 's2-take': 'toy',
      ask: 'ask-ok', adult: 'adult-help', laugh: 'laugh-at', pull: 'pull-up-self', take: 'toy', ignore: 'pretend-not-see',
      hello: 'ask-ok', findadult: 'adult-help', standup: 'help-stand', runaway: 'run-away',
      'care-a': 'ask-ok', 'teacher-a': 'adult-help', 'stay-b': 'stay-with', 'teacher-b': 'adult-help'
    },
    'grow-plant': {
      'g1-water': 'water-drop', 'g1-stone': 'stone', 'g1-dark': 'dark', 'g1-soil': 'take-away',
      'g2-wet': 'wet-soil', 'g2-stonesoft': 'stone-soft', 'g2-rain': 'rain', 'g2-gone': 'seed-gone',
      soil: 'seed', 'g-water': 'water-drop', sprout: 'sprout', remove: 'dig-away', sun: 'sunlight', pull2: 'dig-away',
      seedin: 'seed', wetsoil: 'wet-soil', bloom: 'flower'
    }
  };
  var CROSS = {
    'grow-plant': { 'g3-adult': 'card.help-friend.adult-help' },   // a picture from another task
    // chapter 6, the sea concert (level 1: the things of the stage)
    'concert': { tree: 'card.ch06.sea-tree', flag: 'card.ch06.sea-flag', lamp: 'card.ch06.sea-lamp', flower: 'card.ch06.sea-flower', shell: 'card.ch06.sea-shell', speaker: 'card.ch06.sea-speaker',
      'mat-rice': 'card.ch06.mat-rice', 'mat-bean': 'card.ch06.mat-bean', 'mat-stone': 'card.ch06.mat-stone', 'mat-shell': 'card.ch06.mat-shell', 'mat-feather': 'card.ch06.mat-feather', 'mat-cotton': 'card.ch06.mat-cotton' },   // (level 2: the six materials)
    // chapter 3, the story house: the washing cards of the wash-hands task, and the nine pictures drawn for the chapter (card.ch03.*)
    'complete-stories': { water: 'card.wash-hands.tap-on', soap: 'card.wash-hands.wash', rinse: 'card.wash-hands.rinse',
      owl: 'card.ch03.owl', frog: 'card.ch03.frog', dog: 'card.ch03.dog', 'dark-sky': 'card.ch03.rain-dark', rain: 'card.ch03.rain', 'umbrella-home': 'card.ch03.umbrella-home',
      leave: 'card.ch03.train-leave', move: 'card.ch03.train-move', arrive: 'card.ch03.train-arrive' },
    // chapter 5, the nature farm: the plant cards of the grow-plant task and the six pictures drawn for the chapter (card.ch05.*)
    'care-life': { 'watering-can': 'card.ch05.watering-can', stone: 'card.grow-plant.stone', 'sun-hat': 'card.ch05.sun-hat', seed: 'card.grow-plant.seed', water: 'card.grow-plant.water-drop',
      'wet-soil': 'card.grow-plant.wet-soil', sprout: 'card.grow-plant.sprout', flower: 'card.grow-plant.flower', sun: 'card.grow-plant.sunlight', adult: 'card.ch05.care-leaf',
      'thick-coat': 'card.ch05.thick-coat', 'rain-boots': 'card.ch05.rain-boots' },
    // chapter 6, my home: the door colours and patterns, the chime parts (two circles and two triangles share a picture) and the three rhythm cards (card.ch06.*, card.rhythm.*),
    // and the furniture of the room (the pictures of the shop's furniture)
    'make-together': { 'door-red': 'card.ch06.door-red', 'door-blue': 'card.ch06.door-blue', 'door-yellow': 'card.ch06.door-yellow',
      'pattern-star': 'card.ch06.pattern-star', 'pattern-rainbow': 'card.ch06.pattern-rainbow', 'pattern-wood': 'card.ch06.pattern-wood',
      'circle-1': 'card.ch06.windchime-circle', 'circle-2': 'card.ch06.windchime-circle', 'triangle-1': 'card.ch06.windchime-triangle', 'triangle-2': 'card.ch06.windchime-triangle', 'line-1': 'card.ch06.windchime-line',
      'drum-1': 'card.rhythm.drum', 'drum-2': 'card.rhythm.drum', 'bell-1': 'card.rhythm.bell', 'bell-2': 'card.rhythm.bell', 'clap-1': 'card.rhythm.clap', 'clap-2': 'card.rhythm.clap',
      table: 'furn.table.wood', chair: 'furn.chair.red', 'decor-1': 'furn.lamp.star', 'decor-2': 'furn.plant.flower' }
  };
  // the finale: the helper of each chapter stands for the villager's trouble (level 1), the four pictures of the mood (level 2); the gems of
  // level 3 are the gem icons, the branches and the instruments of levels 3 and 4 are drawn tokens (glyphs.js)
  // chapter 6, level 3 (the song): the four instruments, six copies of each (bell-1 ... bell-6): the bell, the drum and the hands are the pictures of the rhythm levels
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].forEach(function (n) { CROSS.concert['bell-' + n] = 'card.rhythm.bell'; CROSS.concert['shaker-' + n] = 'card.ch06.shaker'; CROSS.concert['drum-' + n] = 'card.rhythm.drum'; CROSS.concert['clap-' + n] = 'card.rhythm.clap'; });
  CROSS['restore-star'] = { fruit: 'npc.rabbit.head.talk', forest: 'npc.fox.head.talk', story: 'npc.bear.head.talk', garden: 'npc.bird.head.talk', farm: 'npc.goat.head.talk', home: 'npc.butter.head.talk',
    lonely: 'card.final.lonely', happy: 'card.final.happy', play: 'card.final.play', 'run-away': 'card.final.run-away',
    'drum-1': 'card.rhythm.drum', 'drum-2': 'card.rhythm.drum', 'drum-3': 'card.rhythm.drum', 'bell-1': 'card.rhythm.bell', 'bell-2': 'card.rhythm.bell', 'bell-3': 'card.rhythm.bell', 'clap-1': 'card.rhythm.clap', 'clap-2': 'card.rhythm.clap', 'clap-3': 'card.rhythm.clap' };   // level 4: the three instruments are the rhythm cards (one picture each)
  // level 2: both places are empty (a small hint of a face and of two friends in the corner is drawn by src/ui/finale-levels.js)
  var FINAL_SLOTS = {};
  ['math', 'cognition', 'language', 'social', 'nature', 'creative'].forEach(function (g) { CROSS['restore-star'][g] = 'icon.gem-' + g; });   // (level 3: the six gems are its cards)
  // the pictures of the empty places of chapter 5 (the seed, the three troubles of the plants, the sunny sky)
  var CARE_SLOTS = { seed: 'card.ch05.thirsty-seed', dry: 'card.ch05.plant-dry', dark: 'card.ch05.plant-dark', bug: 'card.ch05.leaf-bitten', wear: 'card.ch05.weather-sunny' };
  // what a place shows once it was answered right: wet soil for the seed, a healthy plant for each trouble (role 'after'); the animals on their way home (level 4)
  var CARE_AFTER = { seed: 'card.grow-plant.wet-soil', dry: 'card.grow-plant.grow-leaf', dark: 'card.grow-plant.grow-leaf', bug: 'card.grow-plant.grow-leaf', wear: 'card.ch05.animals-home' };
  // chapter 6: the empty places that are the card's own shadow (the chime's shapes), the faded door, the mat with footprints and the row of footprints
  var HOME_SLOTS = { 'circle-a': 'card.ch06.windchime-circle', 'circle-b': 'card.ch06.windchime-circle', 'triangle-a': 'card.ch06.windchime-triangle',
    'triangle-b': 'card.ch06.windchime-triangle', 'line-a': 'card.ch06.windchime-line', room: 'furn.rug.cloud',
    color: 'card.ch06.door-plain', pattern: 'card.ch06.door-plain', doorway: 'card.ch06.zone-door', walkway: 'card.ch06.zone-walk' };
  // slots with their own meaning (the numbered step slots are handled below)
  var SLOTS = { 'help-friend': { cry: 'cry', scrape: 'scrape', fine: 'ok-now' }, 'grow-plant': { dry: 'dry-soil', dark: 'dark', bug: 'bug-leaf' } };
  var GROUPS = { 'help-friend': { first: 'step-first', second: 'step-second' }, 'grow-plant': { first: 'cause', second: 'effect' } };
  var GLYPHS_STORY = { '🤕': 'help-friend.scrape', '😭': 'help-friend.lost-mom' };      // layout block headings
  var FRUIT = { apple: 'apple', banana: 'banana', leaf: 'leaf' };
  var FRUIT_GLYPH = { '🍎': 'apple', '🍌': 'banana', '🍃': 'leaf', 'svg:basket': 'basket', '🗄️': 'shelf' };
  var GEM = { 'svg:dot-red': 'gem-red', 'svg:dot-blue': 'gem-blue', 'svg:dot-yellow': 'gem-yellow', 'svg:dot-green': 'gem-green' };

  // chapter 2 (the forest, story.forest.return-home): the cards of the levels by item id, the baskets and fireflies by slot id, and the pictures
  // that stand for a word on screen (the train and the bridge above the pattern)
  var FOREST = 'story.forest.return-home.';
  var FOREST_ITEMS = { 'animal-1': 'card.ch02.animal-rabbit', 'animal-2': 'card.ch02.animal-squirrel', 'food-1': 'card.fruit.apple', 'food-2': 'card.fruit.banana',
    'tool-1': 'card.ch02.tool-hammer', 'tool-2': 'card.ch02.tool-shovel', 'arrow-up': 'card.ch02.arrow-up', 'arrow-right': 'card.ch02.arrow-right',
    'arrow-left': 'card.ch02.arrow-left', 'arrow-down': 'card.ch02.arrow-down' };
  var FOREST_SLOTS = { 'basket-animal': 'card.ch02.basket-animal', 'basket-food': 'card.ch02.basket-food', 'basket-tool': 'card.ch02.basket-tool' };
  var FOREST_GLYPHS = { '🚂': 'card.ch02.train', '橋': 'card.ch02.bridge' };
  // chapter 4 (the garden, story.garden.help-friends): the cards by item id, the plates by slot id (a guest sitting behind each plate), the snack by kind
  var GARDEN = 'story.garden.help-friends.';
  var GARDEN_ITEMS = { 'stay-with': 'card.help-friend.stay-with', 'adult-help': 'card.help-friend.adult-help', playing: 'card.ch04.turn-playing', next: 'card.ch04.turn-next',
    after: 'card.ch04.turn-after', 'sad-company': 'card.ch04.sad-company', 'sad-alone': 'card.ch04.sad-alone', 'happy-company': 'card.ch04.happy-company' };
  var GARDEN_SNACK = 'card.ch04.flower-snack', GARDEN_GUESTS = { 'plate-1': 'card.ch04.guest-cat', 'plate-2': 'card.ch04.guest-bear', 'plate-3': 'card.ch04.guest-frog' };   // a guest sits behind each plate
  function garden(id, role, o) {
    if (role === 'item' && has(GARDEN_ITEMS, o.id)) return GARDEN_ITEMS[o.id];
    if (role === 'item' && o.kind === 'snack') return GARDEN_SNACK;
    if (role === 'slot' && has(GARDEN_GUESTS, o.id)) return GARDEN_GUESTS[o.id];
    if (role === 'slot' && o.glyph === '❓') return 'icon.slot-question';
    return null;
  }
  function forest(id, role, o) {
    if (role === 'item' && has(FOREST_ITEMS, o.id)) return FOREST_ITEMS[o.id];
    if (role === 'slot' && has(FOREST_SLOTS, o.id)) return FOREST_SLOTS[o.id];
    if (role === 'slot' && id === FOREST + 'L4') return 'card.ch02.firefly';   // each gap of the light path is a firefly waiting for its way
    if (role === 'slot' && o.glyph === '❓') return 'icon.slot-question';
    if ((role === 'glyph' || role === 'item') && has(GEM, o.glyph)) return C + 'logic.' + GEM[o.glyph];
    if (role === 'glyph' && has(FOREST_GLYPHS, o.glyph)) return FOREST_GLYPHS[o.glyph];
    return null;
  }

  // ---- interface pictures (assets/art/icons, certs) ----
  // A drawn token (svg:check) that has a real picture is drawn as that picture everywhere glyphs.html is used.
  var TOKENS = { 'svg:check': 'icon.ui-check', 'svg:lock': 'icon.level-lock', 'svg:star-full': 'icon.star-full', 'svg:star-grey': 'icon.star-empty', 'svg:restart': 'icon.ui-retry',
    'svg:arrow-back': 'icon.ui-back', 'svg:undo': 'icon.ui-undo', 'svg:mark-wrong': 'icon.mark-wrong', 'svg:mark-short': 'icon.mark-short',
    'svg:tier-1': 'icon.tier-1', 'svg:tier-2': 'icon.tier-2', 'svg:tier-3': 'icon.tier-3', 'svg:tier-4': 'icon.tier-4',
    'svg:game-water': 'icon.game-water', 'svg:game-puzzle': 'icon.game-puzzle', 'svg:game-tangram': 'icon.game-tangram' };
  // named interface pictures for places that draw an emoji or a letter now (the emoji stays as the fallback there)
  var ICONS = { speaker: 'icon.ui-speaker', music: 'icon.ui-music', 'music-off': 'icon.ui-music-off', 'speaker-task': 'icon.ui-speaker-task', coin: 'icon.ui-coin', star: 'icon.star-full', 'star-empty': 'icon.star-empty',
    lock: 'icon.level-lock', check: 'icon.ui-check', retry: 'icon.ui-retry', next: 'icon.ui-next', levels: 'icon.ui-levels', map: 'icon.ui-map', done: 'icon.ui-done', hint: 'icon.ui-hint-down', warn: 'icon.ui-warn',
    'area-home': 'icon.area-home', 'area-logic': 'icon.area-logic', 'area-math': 'icon.area-math', 'area-story': 'icon.area-story' };
  // one certificate picture per task (the task ids of tasks.js); a place without a certificate yet shows cert-empty
  var CERTS = { 'math.count.fruit': 'cert-fruit', 'logic.pattern.abab': 'cert-pattern', 'story.sequence.wash-hands': 'cert-wash-hands', 'story.social.help-friend': 'cert-help-friend', 'story.cause-effect.grow-plant': 'cert-grow-plant' };
  // the character picture of each map place (data-place value, or 'games')
  var PLACES = { logic: 'place.forest-fox', story: 'place.story-bear', math: 'place.fruit-rabbit', games: 'place.games-bulldog', home: 'place.home-house', cloudhouse: 'place.cloud-house', garden: 'npc.bird.head.talk', farm: 'npc.goat.head.talk', sea: 'place.sea-otter' };
  // the picture of each piece of furniture: 'furn.' + the item id (chair.red -> furn.chair.red); only the 15 sold pieces have one
  var FURN = ['rug.rainbow', 'rug.star', 'rug.cloud', 'table.wood', 'table.round', 'table.picnic', 'chair.red', 'chair.blue', 'chair.yellow', 'lamp.sun', 'lamp.moon', 'lamp.star', 'plant.sprout', 'plant.sunflower', 'plant.flower'];
  function furniture(id) { return FURN.indexOf(id) >= 0 ? 'furn.' + id : null; }
  // the three shop walls: the wide picture of the wall itself (1086x362), used as the shop card's thumbnail
  var WALLS = ['wall.wood', 'wall.rainbow', 'wall.star'];
  function wall(id) { return WALLS.indexOf(id) >= 0 ? id : null; }
  function place(id) { return has(PLACES, id) ? PLACES[id] : null; }
  function forToken(g) { return typeof g === 'string' && has(TOKENS, g) ? TOKENS[g] : null; }
  ['math','cognition','language','social','nature','creative'].forEach(function (g) { ICONS['gem-' + g] = 'icon.gem-' + g; ICONS['gem-' + g + '-empty'] = 'icon.gem-' + g + '-empty'; });
  // the wisdom tree: stage 0..6 (one more gem lit each) and the finished tree; null for anything else
  function tree(stage) { var id = stage === 'restored' ? 'tree.restored' : (typeof stage === 'number' && stage >= 0 && stage <= 6 && Math.floor(stage) === stage ? 'tree.stage-' + stage : null); return id; }
  function icon(name) { return has(ICONS, name) ? ICONS[name] : null; }
  function certFor(taskId) { return has(CERTS, taskId) ? CERTS[taskId] : null; }

  function has(o, k) { return o !== undefined && Object.prototype.hasOwnProperty.call(o, k); }
  function task(levelId) { var p = String(levelId || '').split('.'); return p[0] === 'story' ? p[2] : (p[0] === 'cloudhouse' || p[0] === 'home' || p[0] === 'sea') ? p[1] : null; }   // the finale's task id is 'cloudhouse.restore-star'

  function artFor(levelId, role, thing) {
    var id = String(levelId || ''), t = task(id), o = typeof thing === 'string' ? { glyph: thing } : (thing || {});
    if (id.indexOf(FOREST) === 0) return forest(id, role, o);
    if (id.indexOf(GARDEN) === 0) return garden(id, role, o);
    if (t) {
      if (role === 'item' && has(CROSS[t], o.id)) return CROSS[t][o.id];
      if (role === 'item' && has(ITEMS[t], o.id)) return C + t + '.' + ITEMS[t][o.id];
      if (role === 'item' && t === 'grow-plant' && o.id === 'g3-adult') return 'card.help-friend.adult-help';
      if (role === 'slot' && t === 'make-together' && has(HOME_SLOTS, o.id)) return HOME_SLOTS[o.id];
      if (role === 'slot' && t === 'restore-star' && has(FINAL_SLOTS, o.id)) return FINAL_SLOTS[o.id];
      if (role === 'slot' && t === 'complete-stories' && o.id === 'door') return 'icon.slot-question';   // the door of the listening level: the empty place to fill
      if (role === 'slot' && t === 'care-life' && has(CARE_SLOTS, o.id)) return CARE_SLOTS[o.id];
      if (role === 'after' && t === 'care-life' && has(CARE_AFTER, o.id)) return CARE_AFTER[o.id];
      if (role === 'slot') {
        var m = /^(?:step-|[ab])([1-6])$/.exec(o.id || '');
        if (m) return 'card.wash-hands.num-' + m[1];
        if (has(SLOTS[t], o.id)) return C + t + '.' + SLOTS[t][o.id];
      }
      if (role === 'group' && has(GROUPS[t], o.id)) return C + t + '.' + GROUPS[t][o.id];
      if (role === 'block' && has(GLYPHS_STORY, o.glyph)) return C + GLYPHS_STORY[o.glyph];
      return null;
    }
    if (id.indexOf('math.count.fruit.') === 0) {
      if (role === 'slot' && has(FOREST_SLOTS, o.id)) return FOREST_SLOTS[o.id];   // level 2 of the changing questions: the animal / food / tool cards and baskets of chapter 2
      if (role !== 'slot' && has(FOREST_ITEMS, o.id)) return FOREST_ITEMS[o.id];
      if (has(FRUIT, o.kind)) return C + 'fruit.' + FRUIT[o.kind];
      if (has(FRUIT_GLYPH, o.glyph)) return C + 'fruit.' + FRUIT_GLYPH[o.glyph];
      return null;
    }
    if (id.indexOf('logic.pattern.') === 0 && has(GEM, o.glyph)) return C + 'logic.' + GEM[o.glyph];
    if (id.indexOf('logic.pattern.') === 0 && role === 'slot' && o.glyph === '❓') return 'icon.slot-question';   // the empty place to fill
    return null;
  }

  // every picture id the table can answer with (for the tests: each must exist in the manifest)
  function allIds() {
    var s = {};
    Object.keys(ITEMS).forEach(function (t) { Object.keys(ITEMS[t]).forEach(function (k) { s[C + t + '.' + ITEMS[t][k]] = 1; }); });
    Object.keys(CROSS).forEach(function (t) { Object.keys(CROSS[t]).forEach(function (k) { s[CROSS[t][k]] = 1; }); });
    Object.keys(CARE_SLOTS).forEach(function (k) { s[CARE_SLOTS[k]] = 1; });
    Object.keys(CARE_AFTER).forEach(function (k) { s[CARE_AFTER[k]] = 1; });
    Object.keys(HOME_SLOTS).forEach(function (k) { s[HOME_SLOTS[k]] = 1; });
    Object.keys(FINAL_SLOTS).forEach(function (k) { s[FINAL_SLOTS[k]] = 1; });
    Object.keys(SLOTS).forEach(function (t) { Object.keys(SLOTS[t]).forEach(function (k) { s[C + t + '.' + SLOTS[t][k]] = 1; }); });
    Object.keys(GROUPS).forEach(function (t) { Object.keys(GROUPS[t]).forEach(function (k) { s[C + t + '.' + GROUPS[t][k]] = 1; }); });
    Object.keys(GLYPHS_STORY).forEach(function (k) { s[C + GLYPHS_STORY[k]] = 1; });
    for (var n = 1; n <= 6; n++) s['card.wash-hands.num-' + n] = 1;
    Object.keys(FRUIT).forEach(function (k) { s[C + 'fruit.' + FRUIT[k]] = 1; });
    Object.keys(FRUIT_GLYPH).forEach(function (k) { s[C + 'fruit.' + FRUIT_GLYPH[k]] = 1; });
    Object.keys(GEM).forEach(function (k) { s[C + 'logic.' + GEM[k]] = 1; });
    Object.keys(TOKENS).forEach(function (k) { s[TOKENS[k]] = 1; });
    s['icon.slot-question'] = 1;
    Object.keys(GARDEN_ITEMS).forEach(function (k) { s[GARDEN_ITEMS[k]] = 1; });
    s[GARDEN_SNACK] = 1; Object.keys(GARDEN_GUESTS).forEach(function (k) { s[GARDEN_GUESTS[k]] = 1; });
    Object.keys(FOREST_ITEMS).forEach(function (k) { s[FOREST_ITEMS[k]] = 1; });
    Object.keys(FOREST_SLOTS).forEach(function (k) { s[FOREST_SLOTS[k]] = 1; });
    Object.keys(FOREST_GLYPHS).forEach(function (k) { s[FOREST_GLYPHS[k]] = 1; });
    s['card.ch02.firefly'] = 1;
    Object.keys(ICONS).forEach(function (k) { s[ICONS[k]] = 1; });
    Object.keys(CERTS).forEach(function (k) { s[CERTS[k]] = 1; });
    s['cert-empty'] = 1;
    for (var t = 0; t <= 6; t++) s['tree.stage-' + t] = 1;
    s['tree.restored'] = 1;
    Object.keys(PLACES).forEach(function (k) { s[PLACES[k]] = 1; });
    FURN.forEach(function (k) { s['furn.' + k] = 1; });
    WALLS.forEach(function (k) { s[k] = 1; });
    return Object.keys(s).sort();
  }

  // the pictures one level will draw (to ask the browser for them before the first screen)
  function forLevel(lvl) {
    var out = {};
    if (!lvl) return [];
    function add(role, o) { var a = artFor(lvl.levelId, role, o); if (a) out[a] = 1; }
    (lvl.items || []).forEach(function (o) { add('item', o); });
    (lvl.slots || []).forEach(function (o) { add('slot', o); add('after', o); });
    (lvl.groups || []).forEach(function (o) { add('group', o); });
    (lvl.layout || []).forEach(function (o) { add('block', o); });
    (lvl.sequence || []).forEach(function (o) { if (!o.slot) add('glyph', o); });
    ((lvl.goal && lvl.goal.glyphs) || []).forEach(function (g) { add('glyph', g); });
    return Object.keys(out);
  }

  return { artFor: artFor, allIds: allIds, forLevel: forLevel, forToken: forToken, place: place, furniture: furniture, wall: wall, tree: tree, icon: icon, certFor: certFor };
});
