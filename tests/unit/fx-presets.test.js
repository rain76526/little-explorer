'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../../src/ui/fx-presets.js');
const F = require('../../src/ui/fx-layer.js');

const AREA = { x: 0, y: 0, w: 390, h: 500 };
const o = (extra) => Object.assign({ area: AREA, point: { x: 195, y: 250 }, points: [{ x: 50, y: 50 }, { x: 150, y: 80 }, { x: 300, y: 60 }], seed: 7 }, extra);

test('every preset plays by its name and gives specs the layer can run (only transform/opacity, known layers, fx.* pictures, at most 24 at once)', () => {
  assert.ok(P.names().length >= 20);
  P.names().forEach((n) => {
    const s = P.specs(n, o());
    assert.ok(s.length >= 1 && s.length <= 24, n + ' ' + s.length);
    s.forEach((x) => {
      assert.match(x.id, /^fx\./, n); assert.ok(['back', 'front', 'top'].includes(x.layer), n);
      assert.ok([x.rect.x, x.rect.y, x.rect.w, x.rect.h].every(Number.isFinite) && x.rect.w > 0 && x.rect.h > 0, n);
      F.frames(x).forEach((k) => assert.deepEqual(Object.keys(k).sort(), ['offset', 'opacity', 'transform']));
    });
  });
});
test('the groups asked for exist: wind, light, leaf, sky, creature, celebrate, move', () => {
  const g = new Set(P.names().map((n) => P.meta(n).group));
  ['wind', 'light', 'leaf', 'sky', 'creature', 'celebrate', 'move'].forEach((x) => assert.ok(g.has(x), x));
  ['wind-gray', 'wind-rainbow', 'wind-swirl', 'light-twinkle', 'light-halo', 'light-ring', 'leaf-fall', 'petal-fall', 'star-leaf-grow', 'cloud-drift', 'rain', 'sunbeam', 'rainbow-small', 'butterfly', 'firefly', 'confetti', 'notes', 'hearts', 'bubbles', 'dust', 'splash'].forEach((n) => assert.ok(P.meta(n), n));
});
test('a quiet screen: while she listens or chooses (during: answer) only the clouds may play; nothing lands on an avoided rectangle (the cards)', () => {
  P.names().forEach((n) => { const s = P.specs(n, o({ during: 'answer' })); assert.equal(s.length > 0, !!P.meta(n).quiet, n); });
  assert.deepEqual(P.names().filter((n) => P.meta(n).quiet), ['cloud-drift']);
  const cards = { x: 0, y: 300, w: 390, h: 200 };
  P.names().forEach((n) => P.specs(n, o({ avoid: [cards] })).forEach((s) => { const b = P.reach(s); assert.ok(b.y + b.h < cards.y - 8 + 0.001 || b.y > cards.y + cards.h + 8, n + ' reaches the cards ' + JSON.stringify(b)); }));
  assert.ok(P.specs('rain', o({ area: { x: 0, y: 0, w: 390, h: 280 }, avoid: [cards] })).length >= 10, 'rain above the cards plays');
});
test('a picture that is not in the manifest is skipped: none at all gives nothing, some gives the rest', () => {
  P.names().forEach((n) => assert.equal(P.specs(n, o({ have: () => false })).length, 0, n));
  const only = (id) => id === 'fx.star-1';
  assert.ok(P.specs('light-twinkle', o({ have: only })).every((s) => s.id === 'fx.star-1') && P.specs('light-twinkle', o({ have: only })).length === 8);
  assert.equal(P.specs('rain', o({ have: only })).length, 0);
});
test('with motion off the drifting things are not shown at all; the things with a resting look keep it', () => {
  const rest = ['light-halo', 'sunbeam', 'rainbow-small', 'wind-rainbow', 'star-leaf-grow', 'cloud-drift'];
  P.names().forEach((n) => {
    const s = P.specs(n, o());
    const shown = s.filter((x) => F.final(x) !== null).length;
    if (rest.includes(n)) assert.ok(shown === s.length && s.length > 0, n + ' keeps its resting look');
    else if (!['light-ring', 'wind-swirl', 'dust', 'splash'].includes(n)) assert.equal(shown, 0, n + ' must not drift when motion is off');
    else assert.equal(shown, 0, n + ' one-shot effects are not shown when motion is off');
  });
});
test('the same seed gives the same scatter; another seed another', () => {
  const a = JSON.stringify(P.specs('confetti', o({ seed: 5 }))), b = JSON.stringify(P.specs('confetti', o({ seed: 5 }))), c = JSON.stringify(P.specs('confetti', o({ seed: 6 })));
  assert.equal(a, b); assert.notEqual(a, c);
});
test('a butterfly is one wing drawn and shown twice (the second mirrored), the pair flapping together on the same path', () => {
  const s = P.specs('butterfly', o({ count: 2 }));
  assert.equal(s.length, 4);
  for (let i = 0; i < s.length; i += 2) { assert.ok(!s[i].mirror && s[i + 1].mirror); assert.deepEqual(s[i].path, s[i + 1].path); assert.ok(s[i].flap && s[i + 1].flap); assert.equal(s[i].origin, '100% 50%'); assert.equal(s[i + 1].origin, '0% 50%'); }
});
test('the most pictures any one preset asks for is under the limit of the layer (30)', () => {
  P.names().forEach((n) => assert.ok(P.specs(n, o({ count: 99 })).length <= 24, n));
});
