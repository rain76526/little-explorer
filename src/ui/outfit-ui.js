/* UI: who the explorer is (the choosing screen, shown once) and the wardrobe (in my home). All rules are in
   src/domain/outfit.js; this file only draws, calls LE.outfit and tells the hero (hero-walk.js) which set of pictures to wear.
   A set is offered only when all six of its pictures are known and loaded (LE.hero.available); without that nothing is
   offered, nothing is asked and she stays the way she has always looked.
   Classic script: shares the page's top-level names (state, store, save, $, button, voice, clear, ...) with app.js. */
let outfitLast = { id: '', at: 0 };
let rolePicked = '';
let coachWasCalm = false;   // was the screen behind the choosing screen a calm one (coach.js)
let roleSwap = false;   // the choosing screen opened from the wardrobe: it shows who she is now and has a way back
let rolePickedAt = 0;
const OUTFIT_TAP_GAP_MS = 350;
const ROLE_SECOND_TAP_MS = 250;

const outfitText = (id, vars) => Object.keys(vars || {}).reduce((t, k) => t.replace('{' + k + '}', vars[k]), LE.voiceLines.textOf('ui.outfit.' + id));
const outfitName = (id) => LE.voiceLines.textOf('outfit.' + id) || id;
const outfitAvail = (set) => !!(LE.hero && LE.hero.available && LE.hero.available(set));
function outfitMessage(text) { $('feedback').textContent = text; }
function outfitSay(ids) { voice.play([].concat(ids), { onUnavailable: () => {} }); }

// The picture file of the standing pose of a set, or null.
function outfitPic(set) {
  const f = LE.art && LE.art.files && LE.art.files[LE.heroWalk.frameId(set, 'stand')];
  return f ? f : null;
}
function outfitImg(set, cls) {
  const f = outfitPic(set);
  if (!f) return '';
  return '<img class="' + cls + '" src="' + f.file + '" width="' + f.w + '" height="' + f.h + '" alt="" data-set="' + set + '">';
}
// A picture that cannot load takes its set out of everything (the hero, the choosing screen, the wardrobe).
function outfitWatchPictures(root) {
  root.addEventListener('error', (e) => {
    const t = e.target;
    if (!t || t.tagName !== 'IMG' || !t.dataset.set) return;
    if (LE.hero && LE.hero.markFailed) LE.hero.markFailed(t.dataset.set);
    outfitRefresh();
  }, true);
}

// She wears what the save says. A set that fails to switch is marked failed, so the next try picks the plain explorer.
function outfitApplyHero(tries) {
  if (!LE.hero || !LE.hero.setSet) return;
  const set = LE.outfit.currentSet(state, outfitAvail);
  LE.hero.setSet(set, (ok) => { if (!ok && (tries || 0) < 3 && LE.outfit.currentSet(state, outfitAvail) !== set) outfitApplyHero((tries || 0) + 1); });
}

function outfitRefresh() {
  outfitApplyHero(0);
  if ($('rolepick')) { if (roleSwap ? LE.outfit.otherGender(state, outfitAvail) : LE.outfit.needsPick(state, outfitAvail)) roleRender(); else roleClose(); }
  if ($('wardrobe')) { if (LE.outfit.hasWardrobe(state, outfitAvail)) wardrobeRender(); else showHome(); }
  else if (document.body.classList.contains('in-home')) renderHome();
}

// ---- the choosing screen ----
function roleOpen(swap) {
  if ($('rolepick')) return;
  roleSwap = !!swap;
  const o = document.createElement('div');
  o.id = 'rolepick'; o.className = 'rolepick';
  o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-labelledby', 'rolepick-title');
  document.body.append(o);
  outfitWatchPictures(o);
  roleRender();
  ['header', 'main'].forEach((s) => { const el = document.querySelector(s); if (el) el.inert = true; });
  const first = o.querySelector('button'); if (first) first.focus();
  const ids = roleIds();
  voice.play(ids, { onUnavailable: () => {} });
  { const c = LE.coach.state(); coachWasCalm = c.calm || !c.armed; }   // (the village map the page opens on was never armed: it has no reminder either)
  LE.coach.arm(roleIds);   // the screen behind is not what to talk about
}
// What the choosing screen says: the question, and (from the wardrobe) who she is now and how to go back.
function roleIds() {
  return roleSwap ? ['outfit.swap.title', 'outfit.swap.now.' + LE.outfit.drawnGender(state, outfitAvail), 'outfit.swap.cancel'] : ['outfit.pick.title'];
}
function roleRender() {
  const o = $('rolepick');
  if (!o) return;
  rolePicked = '';
  const now = LE.outfit.drawnGender(state, outfitAvail);
  const cards = LE.outfit.offered(outfitAvail).map((g) =>
    '<button type="button" class="rolecard' + (roleSwap && g === now ? ' current' : '') + '" data-role="' + g + '" aria-pressed="false" aria-label="' + outfitName(g) + (roleSwap && g === now ? '（現在是這一位）' : '') + '">' + outfitImg(g, 'rolepic') + '<span>' + (g === 'girl' ? '女孩' : '男孩') + (roleSwap && g === now ? '（現在）' : '') + '</span></button>').join('');
  o.innerHTML = '<h2 id="rolepick-title">' + LE.voiceLines.textOf(roleSwap ? 'outfit.swap.title' : 'outfit.pick.title') + '</h2><div class="rolecards">' + cards + '</div><p class="rolehint" role="status"></p>';
  o.querySelectorAll('.rolecard').forEach((b) => { b.onclick = (e) => roleTap(b.dataset.role, e); });
  if (roleSwap) iconButton('不換了', 'back', 'svg:arrow-back', roleStay, 'ib-back', 'rolepick');   // a picture and a word, like the buttons of the levels
}
function roleStay() { roleClose(); outfitSay('outfit.swap.stay'); }
function roleClose() {
  const o = $('rolepick');
  if (o) o.remove();
  ['header', 'main'].forEach((s) => { const el = document.querySelector(s); if (el) el.inert = false; });
  rolePicked = '';
  roleSwap = false;
  LE.coach.arm(() => spoken, { calm: coachWasCalm });   // back to the screen behind it (a calm one stays calm)
}
// First tap picks (the name is said), second tap on the same one chooses. A keyboard or screen-reader click chooses at once.
function roleTap(g, ev) {
  const direct = !ev || ev.detail === 0;
  const now = Date.now();
  const isNow = roleSwap && g === LE.outfit.drawnGender(state, outfitAvail);   // the one she already is
  if (isNow && (direct || (rolePicked === g && now - rolePickedAt >= ROLE_SECOND_TAP_MS))) { roleStay(); return; }
  if (!direct && !(rolePicked === g && now - rolePickedAt >= ROLE_SECOND_TAP_MS)) {
    rolePicked = g; rolePickedAt = now;
    document.querySelectorAll('#rolepick .rolecard').forEach((b) => { const on = b.dataset.role === g; b.classList.toggle('picked', on); b.setAttribute('aria-pressed', String(on)); });
    const hint = document.querySelector('#rolepick .rolehint'); if (hint) hint.textContent = LE.voiceLines.textOf('outfit.pick.hint');
    outfitSay(isNow ? ['outfit.' + g, 'outfit.swap.current'] : ['outfit.' + g, 'outfit.pick.hint']);   // who it is, then what to do (a child who cannot read does not see the written hint)
    return;
  }
  const r = LE.outfit.chooseGender(state, g, outfitAvail);
  if (!r.ok) { outfitRefresh(); return; } // its pictures went away while the screen was open: the screen is redrawn or closed
  const swapped = roleSwap;
  state = r.state;
  save();
  roleClose();
  outfitApplyHero(0);
  if (swapped && $('wardrobe')) wardrobeRender();   // her pictures, the outfits of this character, the button with the other face
  outfitSay(swapped ? 'outfit.swap.done' : 'outfit.pick.done');
  if (!swapped && window.LE && LE.opening) LE.opening.maybePlay();   // the opening, once, after the first choice (it waits for what is being said)
}

// ---- the wardrobe ----
function outfitTap(id, fromEl) {
  const now = Date.now();
  if (outfitLast.id === id && now - outfitLast.at < OUTFIT_TAP_GAP_MS) return; // a double tap is one tap
  outfitLast = { id, at: now };
  if (!store.canSettle()) { outfitMessage(outfitText('nosave')); return; }
  let cardPic = null, cardRect = null;   // the picture that will fly, and where it is (read before the wardrobe is drawn again)
  try { cardPic = fromEl.querySelector('img.opic'); cardRect = cardPic ? cardPic.getBoundingClientRect() : null; } catch (e) { /* no animation then */ }
  const r = LE.outfit.tap(state, id, outfitAvail);
  if (!r.ok) {
    if (r.reason === 'insufficient') outfitMessage(outfitText('short', { n: LE.outfit.get(id).price - state.coins }));
    return;
  }
  state = r.state;
  save(); // coins and outfit are in the same state, so they go in one write
  outfitApplyHero(0);
  wardrobeRender();
  outfitMessage(outfitText(r.action));
  if (r.action === 'bought') motion.flyOutfit(cardPic, cardRect, document.querySelector('#wardrobe .wpic'));
}

function wardrobeRender() {
  const items = LE.outfit.shop(state, outfitAvail);
  const cur = LE.outfit.currentSet(state, outfitAvail);
  const w = document.createElement('div');
  w.id = 'wardrobe'; w.className = 'wardrobe';
  w.innerHTML = '<div class="wpreview">' + outfitImg(cur, 'wpic') + '</div>';
  outfitWatchPictures(w);
  const list = document.createElement('div');
  list.className = 'wlist';
  items.forEach((s) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'outfitbtn' + (s.owned ? ' owned' : ' locked') + (s.worn ? ' worn' : '') + (!s.owned && !s.affordable ? ' short' : '');
    b.dataset.outfit = s.id;
    const status = s.worn ? '穿著（再點換回探險家）' : s.owned ? '已有（點一下換上）' : s.price + ' 枚金幣';
    b.setAttribute('aria-label', s.name + '，' + status);
    b.innerHTML = outfitImg(s.set, 'opic') + '<small>' + s.name + '</small><small class="price">' + (s.worn ? LE.glyphs.html('✔', LE.artMap.icon('check')) + ' 穿著' : s.owned ? '已有' : LE.glyphs.html('💰', LE.artMap.icon('coin')) + ' ' + s.price) + '</small>';
    b.onclick = () => outfitTap(s.id, b);
    list.append(b);
  });
  w.append(list);
  if (typeof homeWardrobeMode === 'function') homeWardrobeMode(true);   // in the home scene: the preview stays whole, the list scrolls
  $('visual').replaceChildren(w);
  $('visual').className = '';
  $('choices').replaceChildren();
  const other = LE.outfit.otherGender(state, outfitAvail);
  if (other) {   // the face of the other explorer, in a blue box: the way to change who she is
    const sw = document.createElement('button');
    sw.type = 'button'; sw.className = 'iconbtn ib-swap'; sw.dataset.swap = other;
    sw.setAttribute('aria-label', '換角色（換成' + outfitName(other) + '）');
    sw.innerHTML = '<span class="ib">' + outfitImg(other, 'swappic') + '</span>';
    sw.append(document.createTextNode('換角色'));
    outfitWatchPictures(sw);
    sw.onclick = () => { if (!store.canSettle()) { outfitMessage(outfitText('nosave')); return; } roleOpen(true); };
    $('choices').append(sw);
  }
  button('回我的家', showHome);
}

function showWardrobe() {
  clear('衣櫃', '換上喜歡的衣服。', ['outfit.wardrobe.hint']);   // says what to do, not the name of the screen
  say(spoken, false);
  wardrobeRender();
  if (!store.canSettle()) outfitMessage(outfitText('nosave'));
}

// The row the home screen adds under its style rows; null when there is nothing to buy or wear.
function outfitWardrobeButton() {
  if (!LE.outfit.hasWardrobe(state, outfitAvail)) return null;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'wardrobe-open'; b.dataset.wardrobeOpen = '1';
  b.innerHTML = outfitImg(LE.outfit.currentSet(state, outfitAvail), 'wopen') + '<span>' + LE.voiceLines.textOf('common.wardrobe') + '</span>';
  b.setAttribute('aria-label', '衣櫃（換衣服）');
  b.onclick = showWardrobe;
  return b;
}

// ---- start ----
function outfitStart() {
  if (!LE.hero || !LE.outfit) return;
  LE.hero.onSetLost = () => outfitRefresh();
  outfitApplyHero(0);
  if (store.canSettle() && LE.outfit.needsPick(state, outfitAvail)) roleOpen();
  else if (window.LE && LE.opening) LE.opening.maybePlay();   // already chosen: the opening is still owed once
}
outfitStart();
