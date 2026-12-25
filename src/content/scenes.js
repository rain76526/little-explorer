/* The scene of each place a child can go into (math = the fruit shop, logic = the forest, story = the story house):
   which picture is behind, which character stands in it (and on which side), what that character says first. Data only.
   - bg: two pictures, one for a phone held upright (port) and one for a wide screen (land); a missing picture means a plain
     colour (see scene.js), never a broken page.
   - npc.poses: talk / happy / wonder pictures of the standing character; a pose that has no picture falls back to talk, and
     that to the small portrait of the map (place.*) - see npcPicture().
   - enabled: false sends that place back to the old page (no scene). It is data, not a setting for children.
   Art ids that do not exist yet are listed in ART_NEEDED, so the artist's list and this file cannot drift apart.
   Classic script: window.LE.scenes and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.scenes = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function scene(area, key, npcId, npcName, side, place, introLine, pickLine, offer) {
    return Object.freeze({
      area: area, enabled: true,
      bg: Object.freeze({ port: 'scene.' + key + '.port', land: 'scene.' + key + '.land' }),
      npc: Object.freeze({
        id: npcId, name: npcName, side: side, portrait: place,
        poses: Object.freeze(Object.assign({ talk: 'npc.' + npcId + '.talk', happy: 'npc.' + npcId + '.happy', wonder: 'npc.' + npcId + '.puzzled' }, offer ? { offer: 'npc.' + npcId + '.offer' } : {})),
        heads: Object.freeze({ talk: 'npc.' + npcId + '.head.talk', happy: 'npc.' + npcId + '.head.happy', wonder: 'npc.' + npcId + '.head.puzzled' })
      }),
      lines: Object.freeze({ intro: introLine, pick: pickLine })
    });
  }

  var SCENES = Object.freeze({
    math: scene('math', 'fruit-shop', 'rabbit', '兔子跳跳', 'right', 'place.fruit-rabbit', 'npc.math.intro', 'npc.math.pick'),
    logic: scene('logic', 'forest', 'fox', '狐狸橘尾', 'left', 'place.forest-fox', 'npc.logic.intro', 'npc.logic.pick'),
    story: scene('story', 'story-house', 'bear', '熊熊棕棕', 'right', 'place.story-bear', 'npc.story.intro', 'npc.story.pick'),
    // the mini-game house: Butter the bulldog (he holds out the thing to pick when he asks)
    games: scene('games', 'games-room', 'butter', '奶油', 'left', 'place.games-bulldog', 'npc.games.intro', 'minigame.zone.subtitle', true)
  });

  // A place that is a full-screen scene but has no character (my home: the room itself is the point). Same shell (top bar with the way
  // back, the middle, the box where the page's own sentences are shown and said), no body picture, no name, no face. Not in SCENES: the
  // places with a character (areas(), byNpc(), the art list) stay as they were.
  var PLAIN = Object.freeze({
    home: Object.freeze({ area: 'home', enabled: true, bg: Object.freeze({ port: null, land: null }), npc: null, lines: Object.freeze({ intro: null, pick: null }), label: '我的家' })
  });
  function plainFor(area) { return Object.prototype.hasOwnProperty.call(PLAIN, area) && PLAIN[area].enabled ? PLAIN[area] : null; }

  // The shared pieces of the dialogue box (one picture each, same for every place).
  var UI_ART = Object.freeze({ frame: 'ui.dialog-frame', name: 'ui.name-plate', next: 'icon.ui-continue' });

  // The places added by the chapters of the main story (the garden, the farm, the cloud house ...) are registered by their chapter's own
  // file, so this file does not change when a chapter does. A registered scene is built with make() (same shape as the four above) and
  // is found by get / forArea / areas / byNpc / artNeeded like them. A place can be registered once.
  var registry = Object.assign({}, SCENES);
  function register(sc) {
    if (!sc || typeof sc.area !== 'string' || !sc.npc || !sc.bg || !sc.lines) throw new Error('not a scene');
    if (Object.prototype.hasOwnProperty.call(registry, sc.area) || Object.prototype.hasOwnProperty.call(PLAIN, sc.area)) throw new Error('scene registered twice: ' + sc.area);
    registry[sc.area] = sc;
    return sc;
  }

  function get(area) { return Object.prototype.hasOwnProperty.call(registry, area) ? registry[area] : null; }
  // The scene to use for a place, or null when it has none or is switched off (the old page is used then).
  function forArea(area) { var s = get(area); return s && s.enabled ? s : null; }
  function areas() { return Object.keys(registry); }
  // The scene whose character is npcId (a line said by another character than the place's own borrows his pictures and name), or null.
  function byNpc(npcId) { var a = areas().filter(function (k) { return registry[k].npc.id === npcId; })[0]; return a ? registry[a] : null; }

  // The picture of the character in a pose: that pose, else the talking one, else the small portrait; has(id) says what exists.
  function npcPicture(sc, pose, has) {
    var order = [sc.npc.poses[pose], sc.npc.poses.talk, sc.npc.portrait];
    for (var i = 0; i < order.length; i++) if (order[i] && has(order[i])) return order[i];
    return null;
  }
  // The small round picture of the character for the dialogue box: that pose, else the talking one, else the map portrait.
  function headPicture(sc, pose, has) {
    var order = [sc.npc.heads[pose], sc.npc.heads.talk, sc.npc.portrait];
    for (var i = 0; i < order.length; i++) if (order[i] && has(order[i])) return order[i];
    return null;
  }
  // The background in the shape of the screen: the picture for that shape, else the other one, else null (a plain colour).
  function bgPicture(sc, upright, has) {
    var order = upright ? [sc.bg.port, sc.bg.land] : [sc.bg.land, sc.bg.port];
    for (var i = 0; i < order.length; i++) if (has(order[i])) return order[i];
    return null;
  }
  // Every picture id the scenes ask for that is not a map portrait (what the artist still has to draw).
  function artNeeded() {
    var out = [];
    areas().forEach(function (a) { var s = registry[a]; out.push(s.bg.port, s.bg.land, s.npc.poses.talk, s.npc.poses.happy, s.npc.poses.wonder, s.npc.poses.offer, s.npc.heads.talk, s.npc.heads.happy, s.npc.heads.wonder); });
    return out.filter(Boolean).concat([UI_ART.frame, UI_ART.name, UI_ART.next]);
  }

  return { SCENES: SCENES, make: scene, register: register, PLAIN: PLAIN, plainFor: plainFor, UI_ART: UI_ART, get: get, forArea: forArea, byNpc: byNpc, areas: areas, npcPicture: npcPicture, headPicture: headPicture, bgPicture: bgPicture, artNeeded: artNeeded };
});
