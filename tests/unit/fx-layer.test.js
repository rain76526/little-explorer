'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../../src/ui/fx-layer.js');
const FX = require('../../src/ui/finale-fx.js');
const L = require('../../src/ui/finale-layout.js');

const rect = { x: 10, y: 20, w: 50, h: 40 };
test('frames: only transform and opacity; a path gives evenly spaced keyframes; a field left out is neutral', () => {
  const f = F.frames({ id: 'a', rect, path: [{ opacity: 0, scale: 0.2 }, { dx: 5, opacity: 1 }, { dx: 9, rot: 10 }] });
  assert.equal(f.length, 3); assert.deepEqual(f.map((x) => x.offset), [0, 0.5, 1]);
  f.forEach((x) => assert.deepEqual(Object.keys(x).sort(), ['offset', 'opacity', 'transform']));
  assert.match(f[1].transform, /translate\(15px,20px\).*scale\(1,1\)/); assert.equal(f[2].opacity, 1);
});
test('final: the last state; a vanishing or fully transparent part is not shown at all; a loop shows its first state', () => {
  assert.equal(F.final({ id: 'a', rect, vanish: true, from: { opacity: 1 }, to: { opacity: 0 } }), null);
  assert.equal(F.final({ id: 'a', rect, from: { opacity: 0 }, to: { opacity: 0 } }), null);
  assert.equal(F.final({ id: 'a', rect, from: { opacity: 0.2 }, to: { opacity: 0.9 } }).opacity, 0.9);
  assert.equal(F.final({ id: 'a', rect, loop: 'alternate', from: { opacity: 0.3 }, to: { opacity: 0.9 } }).opacity, 0.3);
});
test('plan: a missing picture is skipped (the rest plays); past the limit the rest is skipped, never queued', () => {
  const specs = [1, 2, 3, 4].map((i) => ({ id: i === 2 ? 'gone' : 'x' + i, rect }));
  const p = F.plan(specs, (id) => id !== 'gone', 2);
  assert.deepEqual(p.run.map((s) => s.id), ['x1', 'x3']);
  assert.deepEqual(p.skipped.map((s) => s.reason), ['missing', 'limit']);
  assert.equal(F.MAX, 30);
});

// a tiny stand-in DOM to drive create()
function dom() {
  const mk = () => { const e = { children: [], style: {}, dataset: {}, anims: [], className: '', append(c) { c.parentNode = e; e.children.push(c); }, removeChild(c) { e.children.splice(e.children.indexOf(c), 1); c.parentNode = null; }, setAttribute() {}, animate(fr, o) { const a = { fr, o, cancel() { a.cancelled = true; } }; e.anims.push(a); return a; } }; return e; };
  const doc = { createElement: () => mk() };
  return { doc, host: () => mk() };
}
test('create: plays, fades a group, clears everything; with motion off it shows the final state and nothing moves; a missing picture changes nothing else', () => {
  const d = dom(), back = d.host(), front = d.host(), top = d.host();
  let calm = false;
  const art = (id) => (id === 'gone' ? null : { file: id + '.webp', w: 10, h: 10 });
  const l = F.create({ doc: d.doc, back, front, top, art, calm: () => calm, max: 30 });
  assert.ok(l.play({ id: 'fx.a', tag: 't', layer: 'front', rect, from: { opacity: 0 }, to: { opacity: 1 }, duration: 100 }));
  assert.equal(l.play({ id: 'gone', rect }), null);
  assert.equal(l.count(), 1); assert.equal(front.children.length, 1);
  assert.equal(front.children[0].anims.length, 1);
  l.clear(); assert.equal(l.count(), 0); assert.equal(front.children.length, 0);
  calm = true;
  const m = l.play({ id: 'fx.a', tag: 't', layer: 'back', rect, from: { opacity: 0 }, to: { opacity: 1 } });
  assert.equal(m.el.anims.length, 0); assert.equal(m.el.style.opacity, '1');
  assert.equal(l.play({ id: 'fx.a', rect, vanish: true, from: { opacity: 1 }, to: { opacity: 0 } }), null, 'a part that only exists in motion is not shown when motion is off');
  l.dispose(); assert.equal(l.count(), 0); assert.equal(l.play({ id: 'fx.a', rect }), null);
});
test('create: never more than the limit live at once', () => {
  const d = dom(), host = d.host();
  const l = F.create({ doc: d.doc, back: host, front: host, top: host, art: () => ({ file: 'a', w: 1, h: 1 }), max: 5 });
  for (let i = 0; i < 9; i++) l.play({ id: 'a', rect, layer: 'front' });
  assert.equal(l.count(), 5); assert.equal(l.dropped(), 4);
});

const f = (w, h) => ({ w, h }), c = () => f(600, 800);
const ART = { tree: { land: f(1536, 1024), port: f(1024, 1536) }, mayor: c(), butter: c(), mist: c(), badge: f(512, 512), crowd: { mayor: c(), mist: c(), butter: c(), hero: c(), rabbit: c(), fox: c(), bear: c(), bird: c(), goat: c() } };
[[320, 568], [390, 844], [568, 320], [1024, 768]].forEach(([W, H]) => {
  test('the ending\'s effects at ' + W + 'x' + H + ': only transform/opacity keyframes, at most 30 pictures at once, layers as named, the wind spans most of the tree, the seed ends in the heart', () => {
    const P = L.plan(W, H, ART), have = () => true;
    const all = [].concat(FX.grayWind(P), FX.seedFlight(P), FX.rainbow(P, have), FX.leaves(P, 0), FX.shimmer(P, 0));
    all.forEach((s) => { assert.ok(['back', 'front', 'top'].includes(s.layer), s.id); F.frames(s).forEach((k) => assert.deepEqual(Object.keys(k).sort(), ['offset', 'opacity', 'transform'])); });
    // alive together: first the grey strands and the wind passing behind and coming round (they fade / vanish), later the wind in front, the leaves, the stars and the glow
    const rb = FX.rainbow(P, have), front = rb.filter((x) => x.tag === 'rb-front').length;
    const first = FX.grayWind(P).length + rb.length, later = front + FX.leaves(P, 0).length + FX.shimmer(P, 0).length;
    assert.ok(first <= 30 && later <= 30, 'alive ' + first + ' / ' + later);
    FX.rainbow(P, have).forEach((s) => assert.ok(s.rect.w >= P.img.w * 0.9, 'wind width'));
    const seed = FX.seedFlight(P)[0], last = seed.path[seed.path.length - 1];
    assert.ok(Math.abs(seed.rect.x + seed.rect.w / 2 + last.dx - P.heart.x) < 1 && Math.abs(seed.rect.y + seed.rect.h / 2 + last.dy - P.heart.y) < 1);
    // the ending keeps its one reviewed rainbow picture even when the six colour ribbons exist (those are for other places)
    assert.equal(FX.rainbow(P, (id) => FX.BANDS.includes(id) || id === 'fx.rainbow-wind').length, 2);
    // with no picture at all nothing is planned to play
    assert.equal(F.plan(all, () => false).run.length, 0);
  });
});
