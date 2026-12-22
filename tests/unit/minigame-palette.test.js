'use strict';
// Colour is never the only clue: measured limits for the 14 liquids and their patterns.
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../../src/minigame/watersort/palette.js');

test('14 liquids, 14 patterns, each colour bound to its own pattern in a fixed order', () => {
  assert.equal(P.COLORS.length, 14); assert.equal(P.PATTERNS.length, 14);
  assert.equal(new Set(P.COLORS.map((c) => c.hex)).size, 14);
  assert.equal(new Set(P.PATTERNS.map((p) => p.id)).size, 14);
  assert.equal(new Set(P.PATTERN_OF).size, 14);
  assert.deepEqual(P.PATTERN_OF.slice().sort((a, b) => a - b), [...Array(14).keys()]);
  for (let i = 0; i < 14; i++) assert.equal(P.patternIdOf(i), P.PATTERNS[P.PATTERN_OF[i]].id);
  assert.equal(P.COLORS.every((c) => /^#[0-9a-f]{6}$/.test(c.hex) && typeof c.name === 'string'), true);
});
test('the colour maths is right: DeltaE 2000 reference pairs (Sharma 2005) and contrast of black on white', () => {
  const d = (a, b) => P.deltaE2000(a, b);
  assert.ok(Math.abs(d([50, 2.6772, -79.7751], [50, 0, -82.7485]) - 2.0425) < 0.001);
  assert.ok(Math.abs(d([50, 3.1571, -77.2803], [50, 0, -82.7485]) - 2.8615) < 0.001);
  assert.ok(Math.abs(d([60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387]) - 1.2644) < 0.001);
  assert.ok(Math.abs(d([50, 2.5, 0], [73, 25, -18]) - 27.1492) < 0.001);
  assert.ok(Math.abs(P.contrast([0, 0, 0], [255, 255, 255]) - 21) < 1e-9);
});
test('every two liquids differ by DeltaE 2000 >= 18, and still >= 8 under protan, deutan and tritan simulation', () => {
  const m = P.measureColors();
  assert.ok(m.minDeltaE >= P.LIMITS.deltaE, 'min DeltaE ' + m.minDeltaE);
  Object.keys(m.minDeltaECvd).forEach((k) => assert.ok(m.minDeltaECvd[k] >= P.LIMITS.deltaECvd, k + ' ' + m.minDeltaECvd[k]));
});
test('the mark colour on every liquid has contrast >= 4.5', () => {
  assert.ok(P.measureColors().minContrast >= P.LIMITS.contrast);
  P.COLORS.forEach((c) => assert.ok(P.contrast(P.hexToRgb(c.mark), P.hexToRgb(c.hex)) >= 4.5, c.name));
});
test('colour-vision simulation: grey stays grey and the three kinds differ', () => {
  const g = P.simulate([128, 128, 128], 'deutan');
  assert.ok(Math.abs(g[0] - g[1]) < 2 && Math.abs(g[1] - g[2]) < 2);
  assert.notDeepEqual(P.simulate([255, 0, 0], 'protan').map(Math.round), P.simulate([255, 0, 0], 'tritan').map(Math.round));
});
test('pattern strokes are >= 3 wide and separate marks are >= 6 apart; joined marks leave >= 6 of clear space', () => {
  P.PATTERNS.forEach((p) => {
    assert.ok(P.minStroke(p.id) >= P.LIMITS.stroke, p.id + ' stroke');
    assert.ok(P.minGap(p.id) >= P.LIMITS.gap, p.id + ' gap ' + P.minGap(p.id));
    assert.ok(P.openSpace(p.id) >= P.LIMITS.gap, p.id + ' open space');
    const ink = P.inkFraction(P.rasterize(p.id, 48));
    assert.ok(ink > 0.1 && ink < 0.4, p.id + ' ink ' + ink);
  });
});
test('every two patterns differ in at least 10% of the tile, however one is slid over the other', () => {
  for (let i = 0; i < 14; i++) for (let j = i + 1; j < 14; j++) {
    const d = P.patternDifference(P.PATTERNS[i].id, P.PATTERNS[j].id, 24);
    assert.ok(d >= P.LIMITS.patternDifference, P.PATTERNS[i].id + ' / ' + P.PATTERNS[j].id + ' ' + d);
  }
});
test('the pattern check really catches two patterns that are the same', () => {
  assert.equal(P.patternDifference('rings', 'rings', 24), 0);
  assert.ok(P.patternDifference('stripes-flat', 'stripes-upright', 24) > 0.1);
});
test('drawn pattern: the same colour gives the same markup every time, and holds its own fill and mark colour', () => {
  assert.equal(P.patternSvg(3, 'a'), P.patternSvg(3, 'a'));
  assert.ok(P.patternSvg(3, 'a').indexOf(P.COLORS[3].hex) >= 0);
  assert.ok(P.patternSvg(3, 'a').indexOf(P.COLORS[3].mark) >= 0);
  assert.notEqual(P.patternSvg(3, 'a'), P.patternSvg(4, 'a'));
  assert.equal(/emoji|[\u{1F300}-\u{1FAFF}]/u.test(P.patternSvg(5, 'a')), false);
});
