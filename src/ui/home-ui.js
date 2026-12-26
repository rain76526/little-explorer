/* UI: my home. One room (wall with five certificate places, rug, table, chair, lamp, plant) and, below it, one row
   of three styles per position. All rules are in src/domain/home.js; this file only draws and calls LE.home.tap.
   Classic script: shares the page's top-level names (state, store, save, $, button, voice, ...) with app.js. */
let homeLast = { id: '', at: 0 };
const HOME_TAP_GAP_MS = 350;

const homeText = (id, vars) => Object.keys(vars || {}).reduce((t, k) => t.replace('{' + k + '}', vars[k]), LE.voiceLines.textOf('ui.home.' + id));
function homeMessage(text) { $('feedback').textContent = text; }

function homeTap(id, fromEl) {
  const now = Date.now();
  if (homeLast.id === id && now - homeLast.at < HOME_TAP_GAP_MS) return; // a double tap is one tap
  homeLast = { id, at: now };
  if (!store.canSettle()) { homeMessage(homeText('nosave')); say(['ui.home.nosave-voice'], false); return; }
  const piece = LE.home.get(id);
  let fromRect = null;
  try { fromRect = (fromEl || document.querySelector('[data-furniture="' + id + '"]')).getBoundingClientRect(); } catch (e) { /* no animation then */ }
  const r = LE.home.tap(state, id);
  if (!r.ok) {
    if (r.reason === 'insufficient') { homeMessage(homeText('short', { n: piece.price - state.coins })); say(['ui.home.earn'], false); }
    return;
  }
  state = r.state;
  const gem = LE.gems.afterHome(state, new Date().toISOString());   // the creative gem: the first time the room has all five floor pieces
  state = gem.state;
  save();
  renderHome();
  homeMessage(homeText(r.action));
  if (gem.gem && LE.gemsUi) LE.gemsUi.celebrate(gem.gem.id, {});
  motion.arrived(r.action, piece, fromRect);
}

// Where each piece sits on the living-room picture (centre, percent of the picture). Only used while the picture is shown (class art-home);
// without it the pieces stay in a row.
// With the pictures: where each piece stands (x = centre, y = the feet line for standing pieces, the centre for the rug; percent of the
// room picture), how tall it is (percent of the picture height; the width follows the picture). Lamps stand on the lower shelf, plants on
// the upper shelf (left of the books), the rug lies flat on the floor, table and chair stand on the floor. Per-piece heights where the shapes differ.
const ROOM_ART = { rug: { x: 47, y: 82, h: 28, mid: true }, table: { x: 45, y: 90, h: 26 }, chair: { x: 21, y: 89, h: 26 }, lamp: { x: 85, y: 32.5, h: 11 }, plant: { x: 77.5, y: 15.8, h: 15 } };
const ROOM_ART_H = {};
const ROOM_SPOTS = { rug: [50, 84], table: [44, 60], chair: [24, 60], lamp: [91, 27], plant: [75, 12] };
function roomPiece(v) {
  const d = document.createElement('button');
  d.className = 'roompiece';
  d.dataset.room = v.id;
  if (ROOM_SPOTS[v.id]) { d.style.setProperty('--x', ROOM_SPOTS[v.id][0]); d.style.setProperty('--y', ROOM_SPOTS[v.id][1]); }
  if (v.standing && v.id !== 'wall') {
    d.setAttribute('aria-label', v.standing.name + '（點一下收起來）');
    const art = LE.artMap.furniture(v.standing.id), spec = ROOM_ART[v.id], f = art && LE.art && LE.art.files && LE.art.files[art];
    d.innerHTML = '<span class="g">' + LE.glyphs.html(v.standing.glyph, art) + '</span>';
    d.onclick = () => homeTap(v.standing.id);
    if (spec && f) {
      const h = ROOM_ART_H[v.standing.id] || spec.h;
      d.classList.add('pic'); if (spec.mid) d.classList.add('mid');
      d.style.setProperty('--ax', spec.x); d.style.setProperty('--ay', spec.y);
      d.style.setProperty('--aw', (h * 2 / 3 * f.w / f.h).toFixed(2));
      // a picture that cannot load is swapped for the old drawing (glyphs.js); that goes back to the old place and size
      d.addEventListener('error', () => d.classList.remove('pic'), true);
    }
  } else {
    d.className += ' vacant';
    d.disabled = true;
    d.setAttribute('aria-label', v.name + '（還是空的）');
    d.innerHTML = '<small>' + v.name + '</small>';
  }
  return d;
}

function renderHome() {
  const keepScroll = $('choices').scrollTop;   // the list of styles stays where the child had scrolled it
  homeWardrobeMode(false);
  const view = LE.home.view(state);
  const wall = view.find(v => v.id === 'wall');
  const room = document.createElement('div');
  room.className = 'room';

  const w = document.createElement('div');
  w.className = 'wall ' + wall.standing.id.replace('.', '-');
  w.dataset.wall = wall.standing.id;
  const certs = document.createElement('div');
  certs.className = 'certs';
  const wallCells = LE.home.wallCertificates(state);
  { const st = document.getElementById('scene-stage'); if (st) st.classList.toggle('many-certs', wallCells.length > 5); }
  certs.dataset.n = String(wallCells.length);   // more than five places: the row wraps (scene.css)
  wallCells.forEach(c => {
    const b = document.createElement('button');
    b.className = 'cert' + (c.filled ? ' filled' : '');
    b.dataset.cert = c.taskId;
    if (c.filled) {
      b.innerHTML = LE.glyphs.html('🏅', LE.artMap.certFor(c.taskId));
      b.setAttribute('aria-label', c.title + '的獎狀（點一下聽名字）');
      b.onclick = () => { const t = homeText('cert', { task: c.title }); voice.speakText(t, { onUnavailable: () => homeMessage(t) }); };
    } else {
      b.innerHTML = LE.glyphs.html('▫️', 'cert-empty');
      b.disabled = true;
      b.setAttribute('aria-label', c.title + '的獎狀位置（還沒拿到）');
    }
    certs.append(b);
  });
  w.append(certs);
  room.append(w);

  const floor = document.createElement('div');
  floor.className = 'floor';
  view.filter(v => v.id !== 'wall').forEach(v => floor.append(roomPiece(v)));
  room.append(floor);

  $('visual').replaceChildren(room);
  $('visual').className = '';
  document.body.classList.add('in-home');
  motion.hangPending();

  $('choices').replaceChildren();
  view.forEach(v => {
    const row = document.createElement('div');
    row.className = 'stylerow';
    row.dataset.slot = v.id;
    const h = document.createElement('strong');
    h.textContent = v.name;
    row.append(h);
    v.styles.forEach(s => {
      const b = document.createElement('button');
      b.className = 'style' + (s.owned ? ' owned' : ' locked') + (s.placed ? ' placed' : '') + (!s.owned && !s.affordable ? ' short' : '');
      b.dataset.furniture = s.id;
      const status = s.placed ? '擺著（再點收起來）' : s.owned ? '已有（點一下換上）' : s.price + ' 枚金幣';
      b.setAttribute('aria-label', s.name + '，' + status);
      b.innerHTML = '<span class="g' + (LE.artMap.wall(s.id) ? ' gwall' : '') + '">' + LE.glyphs.html(s.glyph, LE.artMap.furniture(s.id) || LE.artMap.wall(s.id)) + '</span><small>' + s.name + '</small><small class="price">' + (s.placed ? LE.glyphs.html('✔', LE.artMap.icon('check')) + ' 擺著' : s.owned ? '已有' : LE.glyphs.html('💰', LE.artMap.icon('coin')) + ' ' + s.price) + '</small>';
      b.onclick = () => homeTap(s.id, b);
      row.append(b);
    });
    $('choices').append(row);
  });
  // the wardrobe (outfit-ui.js): a button only when there is something to buy or wear
  const wardrobe = typeof outfitWardrobeButton === 'function' ? outfitWardrobeButton() : null;
  document.querySelectorAll('#scene-top [data-wardrobe-open]').forEach((e) => e.remove());
  if (wardrobe && homePlain()) { wardrobe.classList.add('in-bar'); $('scene-top').insertBefore(wardrobe, $('scene-hud')); }   // in the scene it sits in the top bar, in sight (not at the end of the long list)
  else if (wardrobe) $('choices').append(wardrobe);
  if (homePlain()) { homePeek(); $('choices').scrollTop = keepScroll; }
}

function showHome() {
  clear('我的家園', '使用探險獲得的金幣布置房間。', store.canSettle() ? ['common.home'] : ['common.home', 'ui.home.nosave-voice']);
  // The home is a full-screen scene without a character: the room and the way back to the village are in sight at once. With
  // ?scene=off (or a scene that cannot be built) it stays on the page, which then scrolls to the room so that it is seen.
  const inScene = homeScene();
  if (LE.coach) LE.coach.calm();   // the home is a place to look around: its words are said once
  say(spoken, false);
  renderHome();
  if (!inScene) homeScrollIntoSight();
  if (!store.canSettle()) homeMessage(homeText('nosave'));
}
function homeScene() {
  if (!(window.LE && LE.scene && LE.scenes && LE.scenes.plainFor)) return false;
  if (LE.scene.active() && LE.scene.area() !== 'home') LE.scene.leave();
  return LE.scene.enter('home');
}
function homeScrollIntoSight() {
  try { $('panel').scrollIntoView({ block: 'start', behavior: window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } catch (e) { /* stays where it is */ }
}
// In the scene the list of styles scrolls by itself (the room does not move). It is given the height of a whole number of rows and a half,
// so that the next row is seen cut at the edge: a child can tell there is more below.
// The wardrobe uses the same scene: its preview stays whole and only the list of clothes scrolls (class scene-wardrobe, scene.css).
function homeWardrobeMode(on) {
  const sc = document.getElementById('scene');
  if (!sc || !sc.classList.contains('scene-plain')) return;
  sc.classList.toggle('scene-wardrobe', !!on);
  const c = $('choices'); if (c) { c.style.flex = ''; c.style.height = ''; }
  $('scene-stage').style.removeProperty('--floorW');
}
function homePlain() { return document.body.classList.contains('in-scene') && !!document.querySelector('#scene.scene-plain'); }
// The room (the wall of certificates and the floor, 3:2) is sized so that all of it fits the middle: all of the height when the styles are
// beside it (wide window), else what is left above a few rows of styles. Then the styles get the rest.
function homeFitRoom() {
  const st = $('scene-stage'), room = document.querySelector('#scene .room'), floor = room && room.querySelector('.floor'), wall = room && room.querySelector('.wall');
  if (!st || !floor) return;
  const wide = innerWidth / innerHeight >= 1.25, cs = getComputedStyle(st);
  const availH = st.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const availW = st.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const maxW = wide ? Math.min(availW * 0.58, 760) : Math.min(availW, 640);
  const row = document.querySelector('#choices .stylerow'), step = row ? row.offsetHeight + 6 : 150;
  const rest = wide ? 0 : Math.min(step * 1.5 + 6, availH * 0.5);   // portrait: room under the room for a row and a half of styles
  st.style.setProperty('--floorW', maxW + 'px');
  // the smallest room: the five certificates in one line (264 px); on a tall window also wide enough that the pieces' 48 px touch boxes do not overlap (330 px)
  const nCerts = room.querySelectorAll('.cert').length;   // six to eight places wrap in two rows of 3 or 4 (scene.css), so the room may be narrower than for one row of five
  const minW = wide ? (nCerts === 6 ? 200 : nCerts <= 8 && nCerts > 6 ? 216 : nCerts === 9 || nCerts === 10 ? 232 : 264) : Math.min(nCerts >= 7 ? 300 : 330, availW);   // upright: seven or eight places are two rows (taller), so the room may be a little narrower to leave the styles their row and a half
  const target = availH - rest - 6;   // the whole room (wall and floor) is this tall at most
  let w = maxW;
  for (let i = 0; i < 8; i++) {   // the wall's height does not follow the width exactly: scale by what is measured until it fits
    const h = room.getBoundingClientRect().height;
    if (h <= target + 1 && (h >= target - 6 || w >= maxW - 1)) break;
    w = Math.min(maxW, Math.max(minW, w * target / h));
    st.style.setProperty('--floorW', Math.floor(w) + 'px');
  }
}
function homePeek() {
  const c = $('choices');
  if (!c || !homePlain()) return;
  homeFitRoom();
  c.style.flex = ''; c.style.height = '';
  const rows = [...c.children].filter((e) => e.classList.contains('stylerow'));
  if (!rows.length) return;
  const avail = c.clientHeight, need = c.scrollHeight;
  if (need <= avail + 1) return;
  const step = rows.length > 1 ? rows[1].offsetTop - rows[0].offsetTop : rows[0].offsetHeight;
  if (avail < step * 1.5) {   // not even a row and a half: the list ends inside an item (the last one that has at least 24 px in sight), so a cut item always shows at the edge
    const cr = c.getBoundingClientRect();
    const its = [...c.querySelectorAll('.style')].map((e) => { const r = e.getBoundingClientRect(); return { t: r.top - cr.top + c.scrollTop, b: r.bottom - cr.top + c.scrollTop }; }).filter((i) => i.t + 24 <= avail && i.b - i.t > 52);
    if (its.length) { const i = its[its.length - 1]; c.style.flex = '0 0 auto'; c.style.height = Math.round(Math.min(avail, i.b - 24)) + 'px'; }
    return;
  }
  const whole = Math.floor(avail / step - 0.5);
  c.style.flex = '0 0 auto'; c.style.height = Math.round((whole + 0.5) * step) + 'px';
}
window.addEventListener('resize', () => { if (homePlain()) homePeek(); });
