/* A small hand that shows what to do (a stand-in drawing until the artists' hand is in): "touch a fruit, then touch its frame" and "touch the green tick".
   Everything here is only a picture: it changes nothing in the round, and any touch of the screen stops it at once.
   Reduced motion: no moving hand; the two things to touch are lit (a ring) for a few seconds instead.
   LE.hintHand.demoPlace(from, to, done)   the hand taps `from` (it lights), moves to `to`, taps, a copy of `from` flies in, and all goes back to where it was
   LE.hintHand.pointAt(el, done)            the hand taps `el` (the green tick) once or twice
   LE.hintHand.stop()                       stops and removes whatever is showing (called by any touch)
   LE.hintHand.idle(key, ms, fn, again)     runs fn after ms without any touch (after a touch: `again` ms); one waiting call per key; idle(key) with no fn cancels it
   LE.hintHand.seen / mark(key)             what has been shown in this visit (memory only; nothing is saved)
   Classic script: window.LE.hintHand. */
(function () {
  'use strict';
  const LE = window.LE = window.LE || {};
  const HAND = '<svg viewBox="0 0 56 64" width="56" height="64" aria-hidden="true"><path d="M22 4c3-2 8 0 8 4v18l4-1c3-1 5 1 5 3l5-1c3-1 5 1 5 4l3 0c3 0 4 3 3 6l-3 14c-1 5-5 8-10 8H27c-4 0-7-2-9-5L8 38c-1-3 1-5 4-4l6 3V8c0-2 1-3 4-4z" fill="#ffe0c2" stroke="#b9774a" stroke-width="2.5" stroke-linejoin="round"/></svg>';   // the fingertip is at 26,5
  const TIP = { x: 26 / 56, y: 5 / 64 };
  let hand = null, running = null, lit = [], timers = new Map(), seen = new Set(), clones = [];
  const reduced = () => { try { if (typeof motion !== 'undefined' && motion.motionOn) return !motion.motionOn(); return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  function center(el) { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function place(pt) { hand.style.left = Math.round(pt.x - TIP.x * 56) + 'px'; hand.style.top = Math.round(pt.y - TIP.y * 64) + 'px'; }
  function mk() { const h = document.createElement('div'); h.className = 'hint-hand'; h.setAttribute('aria-hidden', 'true'); h.innerHTML = HAND; document.body.appendChild(h); return h; }
  function light(el, on) { if (!el) return; el.classList.toggle('demo-lit', on); if (on) lit.push(el); }

  function stop() {
    if (running) running.cancelled = true;
    running = null;
    if (hand) { hand.remove(); hand = null; }
    clones.forEach((c) => c.remove()); clones = [];
    lit.forEach((e) => e.classList.remove('demo-lit')); lit = [];
  }
  document.addEventListener('pointerdown', () => { stop(); timers.forEach((t) => { if (t.fn) { clearTimeout(t.id); t.id = setTimeout(t.run, t.again || t.ms); } }); }, true);
  document.addEventListener('keydown', () => stop(), true);

  async function demoPlace(from, to, done) {
    stop();
    if (!from || !to) { if (done) done(); return; }
    const me = running = { cancelled: false };
    const ok = () => !me.cancelled && document.body.contains(from) && document.body.contains(to);
    if (reduced()) { light(from, true); light(to, true); await wait(5000); if (!me.cancelled) stop(); if (done) done(); return; }
    hand = mk(); hand.style.transition = 'left .6s ease, top .6s ease, transform .15s';
    const a = center(from), b = center(to);
    place({ x: a.x + 60, y: a.y + 70 }); await wait(60); if (!ok()) return;
    place(a); await wait(700); if (!ok()) return;
    hand.style.transform = 'scale(.88)'; light(from, true); await wait(260); if (!ok()) return; hand.style.transform = ''; await wait(300); if (!ok()) return;
    const t = center(to); place(t); light(to, true); await wait(800); if (!ok()) return;
    hand.style.transform = 'scale(.88)'; await wait(220); if (!ok()) return; hand.style.transform = '';
    const fr = from.getBoundingClientRect(), c = from.cloneNode(true);
    c.className = 'demo-fly'; c.style.cssText = 'position:fixed;left:' + fr.left + 'px;top:' + fr.top + 'px;width:' + fr.width + 'px;height:' + fr.height + 'px;margin:0;z-index:60;pointer-events:none;transition:left .6s ease,top .6s ease,transform .6s ease,opacity .3s .5s;';
    document.body.appendChild(c); clones.push(c);
    await wait(30); c.style.left = (b.x - fr.width / 2 * 0.6) + 'px'; c.style.top = (b.y - fr.height / 2 * 0.6) + 'px'; c.style.transform = 'scale(.6)';
    await wait(700); if (!ok()) return;
    c.style.opacity = '0'; await wait(400);
    if (!me.cancelled) stop();
    if (done) done();
  }

  async function pointAt(el, done) {
    stop();
    if (!el) { if (done) done(); return; }
    const me = running = { cancelled: false };
    if (reduced()) { light(el, true); await wait(4000); if (!me.cancelled) stop(); if (done) done(); return; }
    hand = mk(); hand.style.transition = 'left .6s ease, top .6s ease, transform .15s';
    const p = center(el);
    place({ x: p.x + 50, y: p.y + 60 }); await wait(60); if (me.cancelled) return;
    place(p); await wait(750);
    for (let i = 0; i < 2 && !me.cancelled && hand; i++) { hand.style.transform = 'scale(.88)'; light(el, true); await wait(260); if (me.cancelled || !hand) return; hand.style.transform = ''; await wait(420); }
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
  LE.hintHand = { demoPlace, pointAt, stop, idle, mark: (k) => seen.add(k), seen: (k) => seen.has(k), clear: () => { timers.forEach((t) => clearTimeout(t.id)); timers.clear(); stop(); } };
})();
