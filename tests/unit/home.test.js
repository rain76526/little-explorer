'use strict';
// My home: catalog and prices (LEVEL-SPEC-20.md section 4), buy-and-place / replace / recall, the certificate wall,
// and what the save accepts.
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('../../src/domain/home.js');
const S = require('../../src/domain/save.js');
const R = require('../../src/domain/rewards.js');

const st = (o) => Object.assign({ schemaVersion: 9, coins: 0, stars: 0, records: [], furniture: [], levels: {}, certificates: [], placements: {}, hero: { gender: null, outfits: [], worn: null }, gems: {}, tree: { restoredOn: null }, story: { prologueSeen: false, chapters: {} }, migration: { at: 'x', v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: 'a', v4Fingerprint: null, v5Fingerprint: null, v6Fingerprint: null, v7Fingerprint: null, v8Fingerprint: null } }, o);
const frozen = (o) => { Object.freeze(o); Object.values(o).forEach((v) => { if (v && typeof v === 'object') frozen(v); }); return o; };

test('six positions, three styles each, 18 pieces, 96 coins', () => {
  assert.deepEqual(H.SLOTS.map((s) => s.id), ['rug', 'table', 'chair', 'lamp', 'plant', 'wall']);
  assert.equal(H.CATALOG.length, 18);
  H.SLOTS.forEach((s) => assert.equal(H.CATALOG.filter((c) => c.slot === s.id).length, 3, s.id));
  assert.equal(new Set(H.CATALOG.map((c) => c.id)).size, 18);
  assert.equal(H.totalPrice(), 96);
});

test('prices are the spec table, style by style', () => {
  const prices = (slot) => H.CATALOG.filter((c) => c.slot === slot).map((c) => c.price);
  assert.deepEqual(prices('rug'), [3, 6, 9]);
  assert.deepEqual(prices('table'), [4, 7, 10]);
  assert.deepEqual(prices('chair'), [3, 5, 7]);
  assert.deepEqual(prices('lamp'), [2, 4, 6]);
  assert.deepEqual(prices('plant'), [2, 4, 6]);
  assert.deepEqual(prices('wall'), [4, 6, 8]);
  assert.deepEqual(H.CATALOG.filter((c) => c.slot === 'rug').map((c) => c.name), ['彩虹地毯', '星星地毯', '雲朵地毯']);
});

test('buying pays the whole price at once and places the piece', () => {
  const r = H.tap(frozen(st({ coins: 10 })), 'rug.star');
  assert.deepEqual([r.ok, r.action, r.state.coins, r.state.furniture, r.state.placements], [true, 'bought', 4, ['rug.star'], { rug: 'rug.star' }]);
  assert.equal(S.validateV9(r.state), true);
});

test('not enough coins: nothing changes, not even part of the price', () => {
  const s = frozen(st({ coins: 5 }));
  const r = H.tap(s, 'rug.star');
  assert.deepEqual([r.ok, r.action, r.reason], [false, 'none', 'insufficient']);
  assert.equal(r.state, s);
  assert.equal(H.tap(st({ coins: 6 }), 'rug.star').ok, true, 'exactly the price is enough');
});

test('an owned piece replaces the one standing there for free, with no confirmation step', () => {
  let s = st({ coins: 20 });
  s = H.tap(s, 'rug.rainbow').state;
  s = H.tap(s, 'rug.star').state;
  assert.equal(s.coins, 20 - 3 - 6);
  const r = H.tap(s, 'rug.rainbow');
  assert.deepEqual([r.action, r.state.coins, r.state.placements.rug], ['placed', s.coins, 'rug.rainbow']);
  assert.deepEqual(r.state.furniture.slice().sort(), ['rug.rainbow', 'rug.star']);
});

test('a placed piece comes back for free, with no refund, and can be put out again for free', () => {
  let s = H.tap(st({ coins: 10 }), 'lamp.moon').state;
  const back = H.tap(s, 'lamp.moon');
  assert.deepEqual([back.ok, back.action, back.state.coins, back.state.placements, back.state.furniture], [true, 'recalled', 6, {}, ['lamp.moon']]);
  const again = H.tap(back.state, 'lamp.moon');
  assert.deepEqual([again.action, again.state.coins, again.state.placements.lamp], ['placed', 6, 'lamp.moon']);
});

test('tapping the same unowned piece again and again never charges twice', () => {
  let s = st({ coins: 20 });
  const seen = [];
  for (let i = 0; i < 7; i++) { const r = H.tap(s, 'table.wood'); s = r.state; seen.push(r.action); }
  assert.deepEqual(seen, ['bought', 'recalled', 'placed', 'recalled', 'placed', 'recalled', 'placed']);
  assert.equal(s.coins, 16);
  assert.deepEqual(s.furniture, ['table.wood']);
});

test('one piece per position: two positions never hold the same piece, a position never holds two', () => {
  let s = st({ coins: 100 });
  H.CATALOG.forEach((c) => { s = H.tap(s, c.id).state; });
  assert.equal(Object.keys(s.placements).length, 6);
  H.SLOTS.forEach((sl) => assert.equal(H.get(s.placements[sl.id]).slot, sl.id));
  assert.equal(s.coins, 100 - 96);
});

test('the wall: a free default stands at first, a bought style replaces it, recalling goes back to the default', () => {
  const s0 = st({ coins: 5 });
  assert.equal(H.standing(s0, 'wall').id, 'wall.default');
  assert.equal(H.standing(s0, 'rug'), null);
  assert.deepEqual([H.tap(s0, 'wall.default').ok, H.tap(s0, 'wall.default').reason], [false, 'default-wall']);
  const s1 = H.tap(s0, 'wall.wood').state;
  assert.equal(H.standing(s1, 'wall').id, 'wall.wood');
  const s2 = H.tap(s1, 'wall.wood').state;
  assert.equal(H.standing(s2, 'wall').id, 'wall.default');
  assert.deepEqual([s2.coins, s2.placements], [1, {}]);
  const s3 = H.tap(s1, 'wall.default');
  assert.equal(H.standing(s3.state, 'wall').id, 'wall.default', 'tapping the default wall puts it back too');
});

test('pure: the input state is never changed', () => {
  const s = frozen(st({ coins: 9, furniture: ['chair.red'], placements: { chair: 'chair.red' } }));
  ['chair.red', 'chair.blue', 'lamp.sun', 'wall.wood', 'nope'].forEach((id) => assert.doesNotThrow(() => H.tap(s, id)));
});

test('unknown pieces: not tappable, never drawn, and everything else is kept', () => {
  const s = st({ coins: 10, furniture: ['🪴', 'future.sofa', 'rug.cloud'], placements: { rug: 'rug.cloud', sofa: 'future.sofa', plant: '🪴' } });
  assert.deepEqual(H.tap(s, '🪴'), { ok: false, action: 'none', state: s, reason: 'unknown' });
  const v = H.view(s);
  assert.equal(JSON.stringify(v).includes('future.sofa') || JSON.stringify(v).includes('🪴'), false);
  assert.equal(H.standing(s, 'plant'), null, 'an unknown piece in a known position shows as empty');
  const r = H.tap(s, 'lamp.sun').state;
  assert.deepEqual(r.furniture, ['🪴', 'future.sofa', 'rug.cloud', 'lamp.sun']);
  assert.deepEqual(r.placements, { rug: 'rug.cloud', sofa: 'future.sofa', plant: '🪴', lamp: 'lamp.sun' });
});

test('a placement that makes no sense draws as empty and is not touched until the child acts', () => {
  const s = st({ furniture: [], placements: { rug: 'rug.star' } });
  assert.equal(H.standing(s, 'rug'), null, 'not owned');
  const t = st({ furniture: ['chair.red'], placements: { rug: 'chair.red' } });
  assert.equal(H.standing(t, 'rug'), null, 'wrong position');
});

test('view: per position the three styles with owned / placed / affordable', () => {
  const s = H.tap(st({ coins: 7, furniture: ['plant.flower'] }), 'plant.sprout').state;
  const plant = H.view(s).find((p) => p.id === 'plant');
  assert.deepEqual(plant.styles.map((x) => [x.id, x.owned, x.placed, x.affordable]),
    [['plant.sprout', true, true, true], ['plant.sunflower', false, false, true], ['plant.flower', true, false, false]]);
  assert.equal(plant.standing.id, 'plant.sprout');
});

test('the certificate wall has the five old places first (the mainline ones follow, see wall-mainline.test.js); a place fills when its task has a certificate', () => {
  const none = H.wallCertificates(st());
  assert.deepEqual(none.slice(0, 5).map((c) => c.taskId), ['math.count.fruit', 'logic.pattern.abab', 'story.sequence.wash-hands', 'story.social.help-friend', 'story.cause-effect.grow-plant']);
  assert.equal(none.some((c) => c.filled), false);
  const some = H.wallCertificates(st({ certificates: [{ taskId: 'story.sequence.wash-hands', date: 'd' }, { taskId: 'math.count.fruit', date: 'd' }] }));
  assert.deepEqual(some.slice(0, 5).map((c) => c.filled), [true, false, true, false, false], 'the place does not depend on the order they were earned');
});

test('the save: known pieces must stand in their own position and be owned; unknown ones pass', () => {
  const ok = (o) => S.validateV9(st(o));
  assert.equal(ok({ furniture: ['rug.star'], placements: { rug: 'rug.star' } }), true);
  assert.equal(ok({ furniture: ['rug.star'], placements: { table: 'rug.star' } }), false, 'wrong position');
  assert.equal(ok({ furniture: [], placements: { rug: 'rug.star' } }), false, 'not owned');
  assert.equal(ok({ furniture: [], placements: { wall: 'wall.default' } }), true, 'the default wall is always there');
  assert.equal(ok({ furniture: [], placements: { sofa: 'rug.star' } }), true, 'an unknown position is kept');
  assert.equal(ok({ furniture: [], placements: { rug: 'future.rug', bed: 'bed-blue', plant: '🪴' } }), true);
});

test('random taps: coins never negative, coins plus the price of everything owned stays the start amount, save stays valid', () => {
  let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let run = 0; run < 40; run++) {
    const start = Math.floor(rnd() * 120);
    let s = st({ coins: start });
    for (let i = 0; i < 80; i++) {
      s = H.tap(s, H.CATALOG[Math.floor(rnd() * 18)].id).state;
      const spent = s.furniture.reduce((n, id) => n + H.get(id).price, 0);
      assert.equal(s.coins + spent, start);
      assert.equal(S.validateV9(s), true);
      assert.equal(new Set(s.furniture).size, s.furniture.length);
    }
  }
});

test('a win keeps the furniture and where it stands', () => {
  const s = st({ coins: 3, furniture: ['rug.rainbow', 'future.x'], placements: { rug: 'rug.rainbow', odd: 'future.x' } });
  const r = R.settleLevelWin(s, { levelId: 'math.count.fruit.L1', taskId: 'math.count.fruit', area: 'math', instanceId: 'math.count.fruit.L1@t-1-a' }, 0, '2026-12-20T00:00:00.000Z');
  assert.equal(r.settled, true, r.reason);
  assert.deepEqual([r.state.furniture, r.state.placements], [s.furniture, s.placements]);
  assert.equal(r.state.coins, 8);
});

test('wall: an old task a released chapter replaces shows no empty place unless its certificate was earned', () => {
  const hidden = (id) => id === 'story.social.help-friend';
  const none = H.wallCertificates(st(), undefined, hidden), all = H.wallCertificates(st());
  assert.ok(none.length === all.length - 1 && !none.some((c) => c.taskId === 'story.social.help-friend'));
  const got = H.wallCertificates(st({ certificates: [{ taskId: 'story.social.help-friend', date: 'd' }] }), undefined, hidden);
  assert.ok(got.some((c) => c.taskId === 'story.social.help-friend' && c.filled), 'earned: shown as before');
  assert.equal(got.length, all.length);
});
