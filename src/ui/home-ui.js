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
  const view = LE.home.view(state);
  const wall = view.find(v => v.id === 'wall');
  const room = document.createElement('div');
  room.className = 'room';

  const w = document.createElement('div');
  w.className = 'wall ' + wall.standing.id.replace('.', '-');
  w.dataset.wall = wall.standing.id;
  const certs = document.createElement('div');
  certs.className = 'certs';
  LE.home.wallCertificates(state).forEach(c => {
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
  if (wardrobe) $('choices').append(wardrobe);
}

function showHome() {
  clear('我的家園', '使用探險獲得的金幣布置房間。', store.canSettle() ? ['common.home'] : ['common.home', 'ui.home.nosave-voice']);
  say(spoken, false);
  renderHome();
  if (!store.canSettle()) homeMessage(homeText('nosave'));
}
