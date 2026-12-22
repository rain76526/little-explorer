'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../../src/minigame/ui/bottle-draw.js');
const LY = require('../../src/minigame/watersort/layout.js');
const P = require('../../src/minigame/watersort/palette.js');
const fs = require('node:fs'), path = require('node:path');

const plan = LY.planJar({ count: 8, width: 375, height: 500 });

test('defs: one pattern per colour, scaled so a pattern tile is 24 screen pixels, plus the jar clip', () => {
  const d = D.defsMarkup('u1', plan.scale);
  for (let c = 0; c < 14; c++) assert.ok(d.indexOf('id="wsp-u1-' + c + '"') >= 0, 'pattern ' + c);
  assert.equal((d.match(/<pattern /g) || []).length, 14);
  assert.ok(d.indexOf('patternTransform="scale(' + (1 / plan.scale) + ')"') >= 0);
  assert.ok(d.indexOf('id="wsc-u1"') >= 0);
});
test('bottle: one rect per layer, bottom first, in the colour asked for, inside the liquid area; jar picture behind', () => {
  const m = D.bottleMarkup([2, 5, 5], { uid: 'u1', plan, image: D.IMG });
  const layers = [...m.matchAll(/class="ws-layer" data-color="(\d+)"/g)].map((x) => +x[1]);
  assert.deepEqual(layers, [2, 5, 5]);
  assert.ok(m.indexOf('href="' + D.IMG + '"') < m.indexOf('ws-layer'), 'picture is drawn first (behind)');
  assert.ok(m.indexOf('clip-path="url(#wsc-u1)"') > 0);
  assert.ok(m.indexOf('class="ws-shine"') > m.lastIndexOf('ws-layer'), 'highlight over the liquid');
  assert.ok(m.indexOf('aria-hidden="true"') > 0, 'the button carries the label, not the picture');
});
test('bottle: an empty bottle has no layers; a full one has four', () => {
  assert.equal((D.bottleMarkup([], { uid: 'u', plan, image: D.IMG }).match(/ws-layer/g) || []).length, 0);
  assert.equal((D.bottleMarkup([0, 1, 2, 3], { uid: 'u', plan, image: D.IMG }).match(/class="ws-layer"/g) || []).length, 4);
});
test('without the jar picture the same place is drawn by a plain jar and nothing refers to a file', () => {
  const m = D.bottleMarkup([1], { uid: 'u', plan, image: null });
  assert.ok(m.indexOf('ws-jar-fallback') > 0); assert.equal(/href=|\.png/.test(m), false);
});
test('the same layers give the same markup; different colours give different markup', () => {
  const a = D.bottleMarkup([1, 2], { uid: 'u', plan, image: D.IMG });
  assert.equal(a, D.bottleMarkup([1, 2], { uid: 'u', plan, image: D.IMG }));
  assert.notEqual(a, D.bottleMarkup([1, 3], { uid: 'u', plan, image: D.IMG }));
});
test('the jar picture file exists in the repo at the relative path the markup uses (no absolute path, no URL)', () => {
  assert.equal(/^[a-z]+:|^\//i.test(D.IMG), false);
  assert.ok(fs.existsSync(path.join(__dirname, '../..', D.IMG)));
});
test('jar numbers match the picture: glass body 106 wide, liquid area inside it', () => {
  const J = LY.JAR;
  assert.ok(J.liquidX >= 75 && J.liquidX + J.liquidW <= 181 + 1);
  assert.equal(J.liquidH % 4, 2, 'layer height is liquidH / 4 = 31.5');
  assert.equal(J.liquidH / 4, 31.5);
});

test('symbol pictures: a colour with a picture gets its solid fill and a centred <image>; a colour without keeps the drawn pattern; ids are fixed pattern-01..14', () => {
  const plan = LY.planJar({ count: 6, capacity: 4, width: 375, height: 800 });
  assert.equal(D.patternArtId(0), 'pattern-01'); assert.equal(D.patternArtId(8), 'pattern-09'); assert.equal(D.patternArtId(9), 'pattern-10'); assert.equal(D.patternArtId(13), 'pattern-14');
  const m = D.bottleMarkup([1, 2], { uid: 'u', plan, image: D.IMG, patterns: { 1: 'assets/art/pattern/pattern-02.webp' } });
  assert.equal((m.match(/<image class="ws-symbol"/g) || []).length, 1);
  assert.match(m, /data-color="1" href="assets\/art\/pattern\/pattern-02\.webp"/);
  assert.match(m, /class="ws-layer" data-color="1"[^>]*fill="#[0-9a-fA-F]{6}"/, 'solid colour under the symbol');
  assert.match(m, /class="ws-layer" data-color="2"[^>]*fill="url\(#wsp-u-2\)"/, 'colour 2 keeps its drawn pattern');
  assert.equal((m.match(/class="ws-layer"/g) || []).length, 2);
  const none = D.bottleMarkup([1, 2], { uid: 'u', plan, image: D.IMG });
  assert.ok(!/ws-symbol/.test(none), 'no patterns option: exactly as before');
});
test('symbol size on screen: at most 34 px, smaller than the layer, never wider than half the jar; centred on the layer', () => {
  [[375, 16], [768, 16], [320, 11], [375, 5]].forEach(([w, n]) => {
    const plan = LY.planJar({ count: n, capacity: 4, width: w, height: 800 });
    const m = D.bottleMarkup([3], { uid: 'u', plan, image: D.IMG, patterns: { 3: 'x.webp' } });
    const g = /<image class="ws-symbol"[^>]* x="([\d.\-]+)" y="([\d.\-]+)" width="([\d.]+)" height="([\d.]+)"/.exec(m);
    const px = +g[3] * plan.scale;
    assert.ok(px <= 34.01 && px <= plan.layerH - 1.99 && px <= plan.liquidW * 0.5 + 0.01, w + ' ' + n + ' ' + px);
    assert.ok(Math.abs((+g[1] + +g[3] / 2) - (LY.JAR.liquidX + LY.JAR.liquidW / 2)) < 0.01);
  });
});
