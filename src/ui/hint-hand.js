/* A small hand that shows what to do (a stand-in drawing until the artists' hand is in): "touch a fruit, then touch its frame" and "touch the green tick".
   Everything here is only a picture: it changes nothing in the round, and any touch of the screen stops it at once.
   Reduced motion: no moving hand; the two things to touch are lit (a ring) for a few seconds instead.
   LE.hintHand.demoPlace(from, to, done)   the hand taps `from` (it lights), moves to `to`, taps, a copy of `from` flies in, and all goes back to where it was
   LE.hintHand.demoSweep(from, slots, done) the hand takes a card (lit), every free place lights and hops, the hand slides over each; the card goes nowhere (no right answer shown)
   LE.hintHand.pointAt(el, done)            the hand taps `el` (the green tick) once or twice
   LE.hintHand.stop()                       stops and removes whatever is showing (called by any touch)
   LE.hintHand.idle(key, ms, fn, again)     runs fn after ms without any touch (after a touch: `again` ms); one waiting call per key; idle(key) with no fn cancels it
   LE.hintHand.seen / mark(key)             what has been shown in this visit (memory only; nothing is saved)
   Classic script: window.LE.hintHand. */
(function () {
  'use strict';
  const LE = window.LE = window.LE || {};
  // the artists' hand (assets/art/icons/hint.hand.webp, 256 x 256 with a transparent border: the hand is 39 % wide and 72 % high; the fingertip is at 50.8 % / 18.0 %)
  const SIZE = 112, TIP = { x: 0.508, y: 0.18 };
  let S = SIZE;   // (this showing's size: smaller over a small card that has something under it, see demoSweep)
  const handArt = () => (LE.art && LE.art.files && LE.art.files['hint.hand'] && LE.art.files['hint.hand'].file) || 'assets/art/icons/hint.hand.webp';
  let hand = null, running = null, lit = [], timers = new Map(), seen = new Set(), clones = [];
  const reduced = () => { try { if (typeof motion !== 'undefined' && motion.motionOn) return !motion.motionOn(); return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // (a card marked data-tip-top is touched near its top edge: the hand's body hangs below the fingertip and must not cover what stands under the card)
  function center(el) { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: el.dataset && el.dataset.tipTop ? r.top + r.height * 0.1 : r.top + r.height / 2 }; }
  function place(pt) { hand.style.left = Math.round(pt.x - TIP.x * S) + 'px'; hand.style.top = Math.round(pt.y - TIP.y * S) + 'px'; }
  function mk() { const h = document.createElement('div'); h.className = 'hint-hand'; h.style.width = h.style.height = S + 'px'; h.setAttribute('aria-hidden', 'true'); h.innerHTML = '<img src="' + handArt() + '" width="' + S + '" height="' + S + '" alt="" draggable="false"><i class="ring"></i>'; document.body.appendChild(h); return h; }
  // a press: the hand moves 6 px toward the fingertip and shrinks to 92 %, a ring of light opens at the fingertip
  function press() { if (hand) { hand.classList.remove('press'); void hand.offsetWidth; hand.classList.add('press'); } }
  function release() { if (hand) hand.classList.remove('press'); }
  function light(el, on) { if (!el) return; el.classList.toggle('demo-lit', on); if (on) lit.push(el); }

  function stop() {
    if (running) running.cancelled = true;
    running = null;
    if (hand) { hand.remove(); hand = null; }
    clones.forEach((c) => c.remove()); clones = [];
    lit.forEach((e) => { e.classList.remove('demo-lit'); e.classList.remove('demo-hop'); }); lit = [];
  }
  document.addEventListener('pointerdown', () => { stop(); timers.forEach((t) => { if (t.fn) { clearTimeout(t.id); t.id = setTimeout(t.run, t.again || t.ms); } }); }, true);
  document.addEventListener('keydown', () => stop(), true);

  async function demoPlace(from, to, done) {
    S = SIZE;
    stop();
    if (!from || !to) { if (done) done(); return; }
    const me = running = { cancelled: false };
    const ok = () => !me.cancelled && document.body.contains(from) && document.body.contains(to);
    if (reduced()) { light(from, true); light(to, true); await wait(5000); if (!me.cancelled) stop(); if (done) done(); return; }
    hand = mk(); hand.style.transition = 'left .6s ease, top .6s ease';
    const a = center(from), b = center(to);
    place({ x: a.x + 60, y: a.y + 70 }); await wait(60); if (!ok()) return;
    place(a); await wait(700); if (!ok()) return;
    press(); light(from, true); await wait(260); if (!ok()) return; release(); await wait(300); if (!ok()) return;
    const t = center(to); place(t); light(to, true); await wait(800); if (!ok()) return;
    press(); await wait(220); if (!ok()) return; release();
    // what flies is the whole picture of the card (no words, no speaker), as big as the card's picture; it shrinks to the size of a frame as it lands
    const pic = from.querySelector('img.art, svg'), fr = (pic || from).getBoundingClientRect(), c = (pic || from).cloneNode(true);
    const cell = to.querySelector('.empty') || to, cr = cell.getBoundingClientRect();
    c.className = 'demo-fly art'; c.removeAttribute('data-item'); c.style.cssText = 'position:fixed;left:' + fr.left + 'px;top:' + fr.top + 'px;width:' + fr.width + 'px;height:' + fr.height + 'px;margin:0;z-index:60;pointer-events:none;transition:left .6s ease,top .6s ease,width .6s ease,height .6s ease,opacity .3s .5s;';
    document.body.appendChild(c); clones.push(c);
    await wait(30); c.style.left = cr.left + 'px'; c.style.top = cr.top + 'px'; c.style.width = cr.width + 'px'; c.style.height = cr.height + 'px';
    await wait(700); if (!ok()) return;
    c.style.opacity = '0'; await wait(400);
    if (!me.cancelled) stop();
    if (done) done();
  }

  // "how" without a right answer: the hand takes a card (it lights), every free place lights and hops together, the hand slides over each of them one
  // after the other without stopping at any, and the card goes nowhere
  async function demoSweep(from, slots, done) {
    stop();
    if (!from || !slots || !slots.length) { if (done) done(); return; }
    const me = running = { cancelled: false };
    const ok = () => !me.cancelled && document.body.contains(from) && slots.every((x) => document.body.contains(x));
    const lightSlots = () => slots.forEach((x) => { light(x, true); x.classList.add('demo-hop'); });
    if (reduced()) { light(from, true); lightSlots(); await wait(5000); if (!me.cancelled) stop(); if (done) done(); return; }
    S = from.dataset && from.dataset.tipTop ? Math.round(Math.min(SIZE, Math.max(56, from.getBoundingClientRect().height * 0.9 / 0.54))) : SIZE;   // the hand's body hangs about 54 % of its size below the fingertip: it stays inside the card
    hand = mk(); hand.style.transition = 'left .6s ease, top .6s ease';
    const a = center(from);
    place({ x: a.x + 60, y: a.y + 70 }); await wait(60); if (!ok()) return;
    place(a); await wait(700); if (!ok()) return;
    press(); light(from, true); await wait(260); if (!ok()) return; release();
    lightSlots(); await wait(300); if (!ok()) return;
    hand.style.transition = 'left .55s linear, top .55s linear';
    for (let i = 0; i < slots.length; i++) { place(center(slots[i])); await wait(550); if (!ok()) return; }
    await wait(250);
    if (!me.cancelled) stop();
    if (done) done();
  }

  async function pointAt(el, done) {
    S = SIZE;
    stop();
    if (!el) { if (done) done(); return; }
    const me = running = { cancelled: false };
    if (reduced()) { light(el, true); await wait(4000); if (!me.cancelled) stop(); if (done) done(); return; }
    hand = mk(); hand.style.transition = 'left .6s ease, top .6s ease';
    const p = center(el);
    place({ x: p.x + 50, y: p.y + 60 }); await wait(60); if (me.cancelled) return;
    place(p); await wait(750);
    for (let i = 0; i < 2 && !me.cancelled && hand; i++) { press(); light(el, true); await wait(260); if (me.cancelled || !hand) return; release(); await wait(420); }
    if (!me.cancelled) stop();
    if (done) done();
  }

  // run fn after `ms` without any touch; a touch starts the wait again; the key keeps one waiting call
  function idle(key, ms, fn, again) {
    const old = timers.get(key); if (old) { clearTimeout(old.id); timers.delete(key); }
    if (!fn) return;
    const t = { fn, ms, again, id: 0, run: () => { if (timers.get(key) === t) fn(); } };
    t.id = setTimeout(t.run, ms); timers.set(key, t);
  }
  LE.hintHand = { demoPlace, demoSweep, pointAt, stop, idle, mark: (k) => seen.add(k), seen: (k) => seen.has(k), clear: () => { timers.forEach((t) => clearTimeout(t.id)); timers.clear(); stop(); } };
})();
