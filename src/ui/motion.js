/* UI: the small animations of the home (a piece flying in, a plant growing, a certificate hanging up).
   Rules: they only decorate. The state is already changed and saved before any of this runs, every call is wrapped
   so that a failing animation never stops a purchase, and when the person or the device wants no motion
   (prefers-reduced-motion, see motionOn) nothing is added at all: things just appear.
   Classic script: shares the page's top-level names. */
const motion = (function () {
  let pendingCerts = [];   // taskIds earned this visit, waiting for the next time the home is drawn (memory only, never saved)

  // A weak device (two cores or fewer, or 2 GB of memory or less, as the browser reports them) gets no decoration
  // either. The reported numbers are rounded and may be missing; missing means "not weak".
  function lowPower() {
    try {
      const n = navigator;
      return (typeof n.hardwareConcurrency === 'number' && n.hardwareConcurrency <= 2) || (typeof n.deviceMemory === 'number' && n.deviceMemory <= 2);
    } catch (e) { return false; }
  }
  function motionOn() {
    try { return !lowPower() && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }
  function safe(fn) { try { fn(); } catch (e) { /* decoration only */ } }
  function addFor(el, cls, ms) {
    if (!el) return;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), ms);
  }

  // A copy of the glyph travels from the style button to its place in the room.
  function fly(fromRect, toEl, glyph, art) {
    if (!motionOn() || !fromRect || !toEl || !toEl.getBoundingClientRect || !document.body.animate) return;
    let c = null;
    try {
      const to = toEl.getBoundingClientRect();
      c = document.createElement('span');
      c.className = 'flier';
      c.setAttribute('aria-hidden', 'true');
      c.innerHTML = LE.glyphs.html(glyph, art || null);   // the real picture of the piece when it has one, else the old drawing
      c.style.cssText = 'position:fixed;left:' + (fromRect.left + fromRect.width / 2) + 'px;top:' + (fromRect.top + fromRect.height / 2) + 'px;font-size:36px;pointer-events:none;z-index:9;transform:translate(-50%,-50%)';
      document.body.append(c);
      const dx = to.left + to.width / 2 - (fromRect.left + fromRect.width / 2);
      const dy = to.top + to.height / 2 - (fromRect.top + fromRect.height / 2);
      const a = c.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(calc(-50% + ' + dx + 'px),calc(-50% + ' + dy + 'px)) scale(1.3)' }], { duration: 450, easing: 'ease-in-out' });
      const gone = () => c.remove();
      a.onfinish = gone; a.oncancel = gone;
      setTimeout(gone, 700);
    } catch (e) {
      if (c) c.remove();   // thrown half way: do not leave the copy lying on the page
    }
  }

  // What happened to a piece, once the room has been drawn again.
  function arrived(action, piece, fromRect) {
    if (!motionOn()) return;
    safe(() => {
      const spot = document.querySelector('[data-room="' + piece.slot + '"]');
      if (action === 'bought') fly(fromRect, spot, piece.glyph, LE.artMap.furniture(piece.id));
      if (spot && action !== 'recalled' && piece.slot === 'plant') addFor(spot.querySelector('.g'), 'grow', 600);
      else if (spot && action === 'placed') addFor(spot.querySelector('.g'), 'fade', 300);
      if (action !== 'recalled' && piece.slot === 'lamp') addFor(spot, 'glow', 600);
    });
  }

  function queueCert(taskId) { if (typeof taskId === 'string' && pendingCerts.indexOf(taskId) === -1) pendingCerts.push(taskId); }
  // Called after the wall has been drawn: hang each waiting certificate once.
  function hangPending() {
    const list = pendingCerts; pendingCerts = [];
    if (!motionOn()) return;
    safe(() => list.forEach(id => addFor(document.querySelector('[data-cert="' + id + '"]'), 'hang', 800)));
  }
  function pending() { return pendingCerts.slice(); }

  // A round star that was just lost floats down and fades. The star on the bar is already grey by the time this runs;
  // with no motion wanted nothing is added. A failure here changes nothing else.
  function dropStar(fromEl) {
    if (!motionOn() || !fromEl || !fromEl.getBoundingClientRect || !document.body.animate) return;
    let c = null;
    try {
      const r = fromEl.getBoundingClientRect();
      c = document.createElement('span');
      c.className = 'flier';
      c.setAttribute('aria-hidden', 'true');
      c.innerHTML = LE.glyphs.html('svg:star-full');
      c.style.cssText = 'position:fixed;left:' + (r.left + r.width / 2) + 'px;top:' + (r.top + r.height / 2) + 'px;font-size:' + Math.max(24, r.width) + 'px;pointer-events:none;z-index:9;transform:translate(-50%,-50%)';
      document.body.append(c);
      const a = c.animate([{ transform: 'translate(-50%,-50%)', opacity: 1 }, { transform: 'translate(-50%,calc(-50% + 90px)) rotate(25deg)', opacity: 0 }], { duration: 500, easing: 'ease-in' });
      const gone = () => c.remove();
      a.onfinish = gone; a.oncancel = gone;
      setTimeout(gone, 800);
    } catch (e) {
      if (c) c.remove();
    }
  }

  // A new outfit: a copy of its picture on the card travels to the explorer in the preview and lands on her. The
  // wardrobe is already drawn again with her new clothes by the time this runs; with no motion wanted, or a picture
  // that is not there, nothing is added.
  function flyOutfit(fromImg, f, toEl) {   // f: where the card picture was, read before the wardrobe was drawn again
    if (!motionOn() || !fromImg || !f || !toEl || !toEl.getBoundingClientRect || !document.body.animate) return;
    let c = null;
    try {
      const t = toEl.getBoundingClientRect();
      if (!f.width || !t.width) return;
      c = fromImg.cloneNode(false);
      c.className = 'flier flier-outfit';
      c.setAttribute('aria-hidden', 'true');
      c.style.cssText = 'position:fixed;left:' + f.left + 'px;top:' + f.top + 'px;width:' + f.width + 'px;height:' + f.height + 'px;margin:0;pointer-events:none;z-index:9;object-fit:contain';
      document.body.append(c);
      const dx = t.left + t.width / 2 - (f.left + f.width / 2), dy = t.top + t.height / 2 - (f.top + f.height / 2);
      const k = Math.max(1, Math.min(2.2, t.height / f.height));
      const a = c.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + k + ')', opacity: 0.2 }], { duration: 450, easing: 'ease-in-out' });
      const gone = () => c.remove();
      a.onfinish = gone; a.oncancel = gone;
      setTimeout(gone, 700);
    } catch (e) {
      if (c) c.remove();   // thrown half way: do not leave the copy lying on the page
    }
  }

  return { motionOn, lowPower, flyOutfit, arrived, queueCert, hangPending, pending, dropStar };
})();
