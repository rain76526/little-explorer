/* Wires the background music into the screens (src/audio/bgm-boot.js is the music; this file is only the game's side of it):
   - screen(): called by every clear() of app.js: tells the music which place the child is in ('map' = the village, 'area:<area>' = inside a place's
     scene: the fruit shop has its own song) and that the screen is not a quiet one; level(lvl): called by round-ui when a level opens: a level that must be
     listened to (level.quiet === true, or its replay is kind 'listen') mutes the music for as long as the level stays;
   - a small note button in the a row under the village map (a picture, not an emoji, and not the speaker) that switches the music on and off; the setting is remembered
     by the music itself (localStorage 'explorer-bgm', not the save);
   - the parent page: one line "背景音樂由 AI 產生" and an on/off button.
   The place also follows the scene opening and closing (body.in-scene), because clear() runs just before the scene is made.
   Classic script: window.LE.bgmWire and require() in node (the pure part: placeOf, quietOf). */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.bgmWire = api; api.start(); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  var quiet = false, started = false;

  // pure: the place the music is told about
  function placeOf(sceneActive, area, ceremony) { return ceremony ? 'ceremony' : sceneActive && area ? 'area:' + area : 'map'; }
  // pure: a level that must be heard without music
  function quietOf(lvl) { return !!(lvl && (lvl.quiet === true || (lvl.replay && lvl.replay.kind === 'listen'))); }

  function LE() { return root.LE || {}; }
  function send() {
    var L = LE(); if (!L.bgm || !L.bgm.screen) return;
    var s = L.scene, active = !!(s && s.active && s.active()), area = active && s.area ? s.area() : null;
    var cer = !!(root.document && root.document.getElementById('gem-ceremony'));   // the gem ceremony is on screen: its own song
    L.bgm.screen({ place: placeOf(active, area, cer), quiet: quiet });
  }
  function screen() { quiet = false; send(); }
  function level(lvl) { quiet = quietOf(lvl); send(); }

  function icon(on) {
    var L = LE(), id = on ? 'icon.ui-music' : 'icon.ui-music-off', f = L.art && L.art.files && L.art.files[id];
    return f ? f.file : null;
  }
  function paint(btn) {
    var L = LE(), on = !L.bgm || L.bgm.isOn();
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? '背景音樂：開，碰一下關掉' : '背景音樂：關，碰一下打開');
    var src = icon(on); btn.replaceChildren();
    if (src) { var i = root.document.createElement('img'); i.src = src; i.alt = ''; i.setAttribute('aria-hidden', 'true'); i.draggable = false; i.style.cssText = 'width:30px;height:30px;display:block'; btn.append(i); }
    else btn.textContent = on ? '音樂 開' : '音樂 關';
  }
  function makeButton(id) {
    var doc = root.document, b = doc.createElement('button');
    b.type = 'button'; if (id) b.id = id; b.className = 'bgm-toggle';
    b.style.cssText = 'min-width:48px;min-height:48px;padding:6px;border-radius:24px;border:2px solid #e8c98a;background:#fff8e8;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;font-size:14px';
    b.onclick = function () { var L = LE(); if (L.bgm) L.bgm.toggle(); };
    paint(b);
    var L = LE(); if (L.bgm && L.bgm.onChange) L.bgm.onChange(function () { paint(b); });
    return b;
  }
  // the button on the village page, in a row of its own right under the map (the header has no room left on a 1024 window, and a corner of the map is covered by places)
  function mount() {
    var doc = root.document, map = doc && doc.getElementById('map');
    if (!map || !map.parentNode || doc.getElementById('bgm-toggle')) return null;
    var row = doc.createElement('div'); row.id = 'bgm-row'; row.style.cssText = 'display:flex;justify-content:flex-end;margin:6px 4px 0';
    var b = makeButton('bgm-toggle'); row.appendChild(b);
    map.parentNode.insertBefore(row, map.nextSibling);
    return b;
  }
  // the parent page: note(text) is the page's own line writer
  function parentRow(note, host) {
    if (!LE().bgm) return;
    note('背景音樂由 AI 產生，可以在這裡，或用村莊地圖下方的音符按鈕開關。');
    var b = makeButton(null); b.style.marginBottom = '10px'; (host || root.document.getElementById('visual')).append(b);
  }

  function start() {
    if (started || !root.document) return; started = true;
    mount();
    var body = root.document.body;
    if (body && root.MutationObserver) new root.MutationObserver(send).observe(body, { attributes: true, attributeFilter: ['class'], childList: true });
    send();
  }
  return { placeOf: placeOf, quietOf: quietOf, screen: screen, level: level, mount: mount, parentRow: parentRow, start: start };
});
