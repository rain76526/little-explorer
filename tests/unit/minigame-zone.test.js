'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../../src/minigame/router.js');
const Z = require('../../src/minigame/zone-model.js');
const C = require('../../src/minigame/watersort/catalog.js');
const REG = require('../../src/minigame/registry.js');
const PR = require('../../src/minigame/progress.js');
const GL = require('../../src/content/glyphs.js');
const { createMemoryAdapter } = require('../helpers/memory-adapter.js');

const known = C.knownLevel;
const first = C.levels('beginner')[0].id, second = C.levels('beginner')[1].id, third = C.levels('beginner')[2].id;

test('router: the zone, the game list and a real level', () => {
  assert.deepEqual(R.parse('#games', known), { view: 'zone' });
  assert.deepEqual(R.parse('#games/', known), { view: 'zone' });
  assert.deepEqual(R.parse('#games/watersort', known), { view: 'game', game: 'watersort' });
  assert.deepEqual(R.parse('#games/watersort/' + first, known), { view: 'level', game: 'watersort', levelId: first });
});
test('router: anything else is either ours-but-unknown (back to the zone or game list) or not ours (null, ignored)', () => {
  assert.deepEqual(R.parse('#games/puzzle', known), { view: 'game', game: 'puzzle' });   // (its screens live inside this one address)
  assert.deepEqual(R.parse('#games/watersort/nope', known), { view: 'game', game: 'watersort' });
  assert.deepEqual(R.parse('#games/watersort/%E0%A4%A', known), { view: 'game', game: 'watersort' });
  assert.deepEqual(R.parse('#games/watersort/a/b/c', known), { view: 'zone' });
  for (const h of ['', '#', '#home', '#gamesx', '#foo/games', 'games', null, undefined, 5]) assert.equal(R.parse(h, known), null, String(h));
});
test('router: build and parse agree; isOurs only for #games', () => {
  for (const r of [{ view: 'zone' }, { view: 'game', game: 'watersort' }, { view: 'level', game: 'watersort', levelId: first }]) assert.deepEqual(R.parse(R.build(r), known), r);
  assert.equal(R.isOurs('#games'), true); assert.equal(R.isOurs('#games/watersort'), true);
  assert.equal(R.isOurs(''), false); assert.equal(R.isOurs('#gamesx'), false); assert.equal(R.isOurs('#home'), false);
});

function reg() {
  const r = REG.createRegistry();
  r.register({ id: 'watersort', title: '色彩倒水', status: 'playable', listIcon: 'svg:game-water' });
  r.register({ id: 'puzzle', title: '拼圖', status: 'coming-soon', listIcon: 'svg:game-puzzle' });
  r.register({ id: 'tangram', title: '七巧板', status: 'coming-soon', listIcon: 'svg:game-tangram' });
  return r;
}
const store = (seed) => { const a = createMemoryAdapter(seed || {}); const s = PR.createProgressStore(a, { catalogVersion: C.catalogVersion, games: ['watersort'], knownLevel: C.knownLevel }); s.load(); return { a, s }; };

test('the zone shows only the games that can be played: a game not ready has no card; one set to playable appears', () => {
  const r = reg();
  assert.deepEqual(Z.zoneCards(r).map((c) => c.id), ['watersort']);
  const r2 = REG.createRegistry(); r2.register({ id: 'watersort', title: 'a', status: 'playable', listIcon: 'svg:game-water' }); r2.register({ id: 'puzzle', title: 'b', status: 'playable', listIcon: 'svg:game-puzzle' }); r2.register({ id: 'tangram', title: 'c', status: 'coming-soon', listIcon: 'svg:game-tangram' });
  assert.deepEqual(Z.zoneCards(r2).map((c) => c.id), ['watersort', 'puzzle']);
  r2.register({ id: 'next', title: 'd', status: 'playable', listIcon: 'svg:game-tangram' });
  assert.deepEqual(Z.zoneCards(r2).map((c) => c.id), ['watersort', 'puzzle', 'next']);
});

test('zone cards: three games, one playable, two coming soon; every card has a picture that exists', () => {
  const cards = Z.gameCards(reg());
  assert.deepEqual(cards.map((c) => [c.id, c.playable]), [['watersort', true], ['puzzle', false], ['tangram', false]]);
  cards.forEach((c) => assert.ok(GL.html(c.glyph).indexOf('<svg') >= 0, c.glyph));
});
test('every picture the zone and the board use is drawn (no raw token on screen)', () => {
  for (const g of ['svg:game-house', 'svg:game-water', 'svg:game-puzzle', 'svg:game-tangram', 'svg:lock', 'svg:check', 'svg:tier-1', 'svg:tier-2', 'svg:tier-3', 'svg:tier-4', 'svg:arrow-back', 'svg:undo', 'svg:restart']) assert.ok(GL.html(g).indexOf('<svg') >= 0, g);
  Object.values(Z.TIER_GLYPH).forEach((g) => assert.ok(GL.html(g).indexOf('<svg') >= 0));
});
test('tier buttons: four tiers, totals, done counts, next level to play', () => {
  const { s } = store();
  let t = Z.tierButtons(C, s.snapshot());
  assert.deepEqual(t.map((x) => x.tier), ['beginner', 'easy', 'normal', 'challenge']);
  t.forEach((x) => { assert.equal(x.done, 0); assert.equal(x.total, C.levels(x.tier).length); assert.equal(x.next, C.levels(x.tier)[0].id); });
  s.record('watersort', first, 9, true);
  t = Z.tierButtons(C, s.snapshot());
  assert.equal(t[0].done, 1); assert.equal(t[0].next, second); assert.equal(t[1].done, 0);
});
test('level cards: first open, rest locked; finishing one opens the next of the same tier only; best count shown only with a proof', () => {
  const { s } = store();
  let cards = Z.levelCards(C, s.snapshot(), 'beginner');
  assert.deepEqual(cards.slice(0, 3).map((c) => c.state), ['open', 'locked', 'locked']);
  assert.deepEqual(cards.map((c) => c.number), cards.map((c, i) => i + 1));
  s.record('watersort', first, 7, true);
  cards = Z.levelCards(C, s.snapshot(), 'beginner');
  assert.deepEqual(cards.slice(0, 3).map((c) => c.state), ['done', 'open', 'locked']);
  assert.equal(cards[0].best, 7); assert.equal(cards[1].best, null);
  assert.equal(Z.levelCards(C, s.snapshot(), 'easy')[1].state, 'locked', 'another tier is untouched');
});
test('level cards: a finished level without a proof shows no best even if a number were present', () => {
  const fake = { progress: { watersort: { levels: { [first]: { completed: true, bestMoves: 3 } } } } };
  const noBest = Object.assign({}, C, { showsBest: () => false });
  assert.equal(Z.levelCards(noBest, fake, 'beginner')[0].best, null);
});
test('canOpen: open or finished levels yes, locked or unknown no (an address cannot skip a level)', () => {
  const { s } = store();
  assert.equal(Z.canOpen(C, s.snapshot(), first), true);
  assert.equal(Z.canOpen(C, s.snapshot(), third), false);
  assert.equal(Z.canOpen(C, s.snapshot(), 'nope'), false);
  s.record('watersort', first, 7, true);
  assert.equal(Z.canOpen(C, s.snapshot(), second), true);
  assert.equal(Z.tierOf(C, second), 'beginner'); assert.equal(Z.tierOf(C, 'nope'), null);
});
test('the local-storage adapter is lazy (a denied storage throws inside the call, not at construction) and touches only the key given', () => {
  const calls = [];
  const win = { get localStorage() { throw new Error('denied'); } };
  const ad = PR.createLocalStorageAdapter(win);
  assert.throws(() => ad.get('k'));
  const s = PR.createProgressStore(ad, { catalogVersion: 1, games: ['watersort'], knownLevel: C.knownLevel });
  assert.equal(s.load().mode, 'readonly');
  const win2 = { localStorage: { getItem: (k) => { calls.push(['get', k]); return null; }, setItem: (k) => calls.push(['set', k]), removeItem: (k) => calls.push(['remove', k]) } };
  const s2 = PR.createProgressStore(PR.createLocalStorageAdapter(win2), { catalogVersion: 1, games: ['watersort'], knownLevel: C.knownLevel }); s2.load(); s2.record('watersort', first, 5, true);
  assert.ok(calls.length > 0 && calls.every((c) => c[1] === PR.KEY), JSON.stringify(calls));
});

test('a typed address of the tangram (not ready, no card) is the zone', () => {
  assert.deepEqual(R.parse('#games/tangram'), { view: 'zone' });
  assert.deepEqual(R.parse('#games/tangram/anything'), { view: 'zone' });
});
