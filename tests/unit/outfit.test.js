'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const O = require('../../src/domain/outfit.js');
const S = require('../../src/domain/save.js');

const st = (o, hero) => Object.assign(S.freshSaveV5(), o, hero ? { hero: Object.assign({ gender: null, outfits: [], worn: null }, hero) } : {});
const deepFreeze = (o) => { Object.freeze(o); Object.values(o).forEach((v) => { if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v); }); return o; };
const only = (...ids) => (id) => ids.indexOf(id) !== -1; // avail(): these sets have all their pictures
const ALL = only('girl', 'boy', 'princess-a', 'princess-b', 'prince-a', 'prince-b');

test('catalog: four outfits, two per character, prices 8 and 12, ids and names unique', () => {
  assert.deepEqual(O.OUTFITS.map((c) => [c.id, c.gender, c.price]), [['princess-a', 'girl', 8], ['princess-b', 'girl', 12], ['prince-a', 'boy', 8], ['prince-b', 'boy', 12]]);
  assert.equal(new Set(O.OUTFITS.map((c) => c.name)).size, 4);
  assert.equal(O.totalPrice('girl'), 20);
  assert.equal(O.totalPrice('boy'), 20);
  assert.equal(O.totalPrice(), 40);
  assert.equal(Object.isFrozen(O.OUTFITS), true);
  assert.equal(O.get('princess-a').gender, 'girl');
  assert.equal(O.get('nope'), null);
  assert.equal(O.get(undefined), null);
  assert.equal(O.get('constructor'), null, 'no prototype ids');
});

test('character: unchosen counts as the default girl; the choice screen shows only with a real choice', () => {
  assert.equal(O.genderOf(st()), 'girl');
  assert.equal(O.genderOf(st({}, { gender: 'boy' })), 'boy');
  assert.equal(O.needsPick(st(), ALL), true);
  assert.equal(O.needsPick(st(), only('girl')), false, 'boy pictures missing: no choice, she is the girl');
  assert.equal(O.needsPick(st(), only('boy')), false, 'only one character: no choice');
  assert.equal(O.needsPick(st(), () => false), false);
  assert.equal(O.needsPick(st({}, { gender: 'girl' }), ALL), false, 'asked once');
  assert.equal(O.needsPick(st({}, { gender: 'boy' }), ALL), false);
  assert.deepEqual(O.offered(only('girl', 'boy')), ['girl', 'boy']);
  assert.deepEqual(O.offered(only('girl')), ['girl']);
  assert.deepEqual(O.offered(), ['girl', 'boy'], 'no avail function: everything');
});

test('chooseGender: sets the character; keeps the bought list; an outfit of the other character is no longer worn', () => {
  const s = deepFreeze(st({ coins: 5 }, { gender: 'girl', outfits: ['princess-a'], worn: 'princess-a' }));
  const r = O.chooseGender(s, 'boy', ALL);
  assert.deepEqual([r.ok, r.action, r.reason], [true, 'chosen', null]);
  assert.deepEqual(r.state.hero, { gender: 'boy', outfits: ['princess-a'], worn: null });
  assert.equal(r.state.coins, 5);
  assert.equal(S.validateV5(r.state), true);
  const back = O.chooseGender(r.state, 'girl', ALL).state;
  assert.deepEqual(back.hero, { gender: 'girl', outfits: ['princess-a'], worn: null }, 'bought outfits stay; she asks again to wear');
  const same = O.chooseGender(s, 'girl', ALL);
  assert.deepEqual([same.ok, same.action], [true, 'none']);
  assert.equal(same.state, s);
  const first = O.chooseGender(st(), 'boy', ALL);
  assert.deepEqual(first.state.hero, { gender: 'boy', outfits: [], worn: null });
});

test('swap: coins untouched, bought outfits of both characters are kept, only the current character\'s are shown', () => {
  let s = deepFreeze(st({ coins: 30 }, { gender: 'girl', outfits: ['princess-a', 'mystery-9'], worn: 'princess-a' }));
  const toBoy = O.chooseGender(s, 'boy', ALL).state;
  assert.equal(toBoy.coins, 30);
  assert.deepEqual(toBoy.hero.outfits, ['princess-a', 'mystery-9'], 'nothing bought is dropped, an id of a newer build too');
  assert.equal(toBoy.hero.worn, null);
  assert.equal(O.currentSet(toBoy, ALL), 'boy');
  assert.deepEqual(O.shop(toBoy, ALL).map((x) => x.id), ['explorer', 'prince-a', 'prince-b']);
  assert.equal(O.shop(toBoy, ALL).every((x) => !x.owned || x.id === 'explorer'), true);
  const bought = O.tap(toBoy, 'prince-a', ALL);
  assert.equal(bought.action, 'bought'); assert.equal(bought.state.coins, 30 - 8);
  const backToGirl = O.chooseGender(bought.state, 'girl', ALL).state;
  const princess = O.shop(backToGirl, ALL).find((x) => x.id === 'princess-a');
  assert.equal(princess.owned, true, 'bought before, still hers');
  assert.equal(O.tap(backToGirl, 'princess-a', ALL).action, 'worn', 'wearing it again costs nothing');
  assert.deepEqual(O.chooseGender(bought.state, 'girl', ALL).state.hero.outfits, ['princess-a', 'mystery-9', 'prince-a']);
  assert.equal(S.validateV5(toBoy) && S.validateV5(backToGirl), true);
  assert.equal(O.tap(toBoy, 'princess-b', ALL).reason, 'wrong-gender', 'the other character\'s outfit cannot be bought or worn');
});

test('swap: the swap button is offered only when the other character has all its pictures', () => {
  const g = st({}, { gender: 'girl' }), b = st({}, { gender: 'boy' });
  assert.equal(O.otherGender(g, ALL), 'boy');
  assert.equal(O.otherGender(b, ALL), 'girl');
  assert.equal(O.otherGender(g, only('girl')), null);
  assert.equal(O.otherGender(b, only('girl')), null, 'a boy whose pictures are missing is drawn as the girl: nothing to swap to');
  assert.equal(O.otherGender(b, only('boy')), null);
  assert.equal(O.otherGender(st(), ALL), 'boy', 'not chosen yet counts as the default girl');
});

test('chooseGender: refuses an unknown character or one whose pictures are missing, changing nothing', () => {
  const s = st();
  for (const g of ['robot', undefined, null, 'GIRL', 7]) {
    const r = O.chooseGender(s, g, ALL);
    assert.deepEqual([r.ok, r.reason, r.state === s], [false, 'unknown', true], String(g));
  }
  const r = O.chooseGender(s, 'boy', only('girl'));
  assert.deepEqual([r.ok, r.reason, r.state === s], [false, 'unavailable', true]);
});

test('currentSet: the worn outfit when known, owned, of this character and available; otherwise the plain explorer', () => {
  const worn = (o, g) => st({}, Object.assign({ gender: g || 'girl' }, o));
  assert.equal(O.currentSet(worn({ outfits: ['princess-a'], worn: 'princess-a' }), ALL), 'princess-a');
  assert.equal(O.currentSet(worn({}), ALL), 'girl');
  assert.equal(O.currentSet(worn({}, 'boy'), ALL), 'boy');
  assert.equal(O.currentSet(st(), ALL), 'girl', 'unchosen');
  assert.equal(O.currentSet(worn({ outfits: ['princess-a'], worn: 'prince-a' }), ALL), 'girl', 'the other character\'s outfit');
  assert.equal(O.currentSet(worn({ outfits: [], worn: 'princess-a' }), ALL), 'girl', 'worn but not owned');
  assert.equal(O.currentSet(worn({ outfits: ['x'], worn: 'x' }), ALL), 'girl', 'an id of a newer build is kept, not drawn');
  assert.equal(O.currentSet(worn({ outfits: ['princess-a'], worn: 'princess-a' }), only('girl', 'boy')), 'girl', 'its pictures are missing');
  assert.equal(O.currentSet(worn({}, 'boy'), only('girl')), 'girl', 'boy pictures missing: the default girl');
  assert.equal(O.currentSet(worn({}, 'boy'), () => false), 'girl');
  assert.equal(O.drawnGender(worn({}, 'boy'), only('girl')), 'girl');
  assert.equal(O.drawnGender(worn({}, 'boy'), ALL), 'boy');
});

test('shop: the plain explorer first, then only this character\'s outfits that are available', () => {
  const girl = O.shop(st({ coins: 9 }, { gender: 'girl' }), ALL);
  assert.deepEqual(girl.map((x) => x.id), ['explorer', 'princess-a', 'princess-b']);
  assert.deepEqual(girl.map((x) => x.price), [0, 8, 12]);
  assert.deepEqual(girl.map((x) => x.affordable), [true, true, false]);
  assert.deepEqual(girl.map((x) => x.worn), [true, false, false]);
  assert.deepEqual(O.shop(st({}, { gender: 'boy' }), ALL).map((x) => x.id), ['explorer', 'prince-a', 'prince-b']);
  assert.deepEqual(O.shop(st({}, { gender: 'girl' }), only('girl', 'boy', 'princess-b')).map((x) => x.id), ['explorer', 'princess-b'], 'a missing set is not shown');
  assert.deepEqual(O.shop(st({}, { gender: 'girl' }), only('girl')).map((x) => x.id), ['explorer']);
  const own = O.shop(st({ coins: 0 }, { gender: 'girl', outfits: ['princess-a'], worn: 'princess-a' }), ALL);
  assert.deepEqual(own.map((x) => [x.owned, x.worn, x.affordable]), [[true, false, true], [true, true, true], [false, false, false]]);
  assert.equal(O.hasWardrobe(st({}, { gender: 'girl' }), ALL), true);
  assert.equal(O.hasWardrobe(st({}, { gender: 'girl' }), only('girl')), false, 'nothing to sell: no wardrobe button');
});

test('tap: buying pays the whole price and wears the outfit in the same new state; the input is not touched', () => {
  const s = deepFreeze(st({ coins: 10 }, { gender: 'girl' }));
  const r = O.tap(s, 'princess-a', ALL);
  assert.deepEqual([r.ok, r.action, r.reason, r.state.coins], [true, 'bought', null, 2]);
  assert.deepEqual(r.state.hero, { gender: 'girl', outfits: ['princess-a'], worn: 'princess-a' });
  assert.equal(S.validateV5(r.state), true);
  assert.equal(s.coins, 10);
  assert.deepEqual(s.hero.outfits, []);
});

test('tap: not enough coins changes nothing; exactly enough works and leaves 0', () => {
  const s = st({ coins: 7 }, { gender: 'girl' });
  const r = O.tap(s, 'princess-a', ALL);
  assert.deepEqual([r.ok, r.action, r.reason, r.state === s], [false, 'none', 'insufficient', true]);
  const e = O.tap(st({ coins: 8 }, { gender: 'girl' }), 'princess-a', ALL);
  assert.deepEqual([e.ok, e.state.coins], [true, 0]);
  const b = O.tap(st({ coins: 11 }, { gender: 'girl' }), 'princess-b', ALL);
  assert.deepEqual([b.ok, b.reason], [false, 'insufficient']);
});

test('tap: an owned outfit is worn for free; tapping the worn one takes it off; the explorer is always wearable', () => {
  const s = st({ coins: 0 }, { gender: 'girl', outfits: ['princess-a', 'princess-b'], worn: 'princess-a' });
  const b = O.tap(s, 'princess-b', ALL);
  assert.deepEqual([b.action, b.state.coins, b.state.hero.worn, b.state.hero.outfits], ['worn', 0, 'princess-b', ['princess-a', 'princess-b']]);
  const off = O.tap(s, 'princess-a', ALL);
  assert.deepEqual([off.action, off.state.hero.worn], ['removed', null]);
  const ex = O.tap(s, 'explorer', ALL);
  assert.deepEqual([ex.ok, ex.action, ex.state.hero.worn, ex.state.hero.outfits], [true, 'removed', null, ['princess-a', 'princess-b']]);
  const already = O.tap(ex.state, 'explorer', ALL);
  assert.deepEqual([already.ok, already.action, already.state === ex.state], [true, 'none', true]);
});

test('tap: refuses the other character\'s outfit, an unknown id, and a set whose pictures are missing - nothing changes, no coins move', () => {
  const s = st({ coins: 50 }, { gender: 'girl' });
  for (const [id, reason, avail] of [['prince-a', 'wrong-gender', ALL], ['nope', 'unknown', ALL], [undefined, 'unknown', ALL], ['__proto__', 'unknown', ALL], ['princess-a', 'unavailable', only('girl', 'boy')]]) {
    const r = O.tap(s, id, avail);
    assert.deepEqual([r.ok, r.action, r.reason, r.state === s], [false, 'none', reason, true], String(id));
    assert.equal(r.state.coins, 50);
  }
  const boy = st({ coins: 50 }, { gender: 'boy' });
  assert.equal(O.tap(boy, 'princess-a', ALL).reason, 'wrong-gender');
  assert.equal(O.tap(boy, 'prince-a', ALL).action, 'bought');
});

test('tap: unchosen (null) acts as the girl, so a girl without a choice can still dress up', () => {
  const r = O.tap(st({ coins: 8 }), 'princess-a', ALL);
  assert.equal(r.action, 'bought');
  assert.equal(r.state.hero.gender, null, 'the choice itself is not made by shopping');
  assert.equal(O.currentSet(r.state, ALL), 'princess-a');
  assert.equal(O.tap(st({ coins: 99 }), 'prince-a', ALL).reason, 'wrong-gender');
});

test('tap: the same outfit twice never charges twice; coins plus prices of everything owned stay the start amount (random taps)', () => {
  let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const ids = ['explorer', 'princess-a', 'princess-b', 'prince-a', 'prince-b', 'nope'];
  for (let round = 0; round < 40; round++) {
    let s = st({ coins: 30 }, { gender: rnd() < 0.5 ? 'girl' : 'boy' });
    for (let i = 0; i < 60; i++) {
      const roll = rnd();
      if (roll < 0.15) s = O.chooseGender(s, rnd() < 0.5 ? 'girl' : 'boy', ALL).state;
      else s = O.tap(s, ids[Math.floor(rnd() * ids.length)], ALL).state;
      assert.ok(s.coins >= 0);
      const spent = s.hero.outfits.reduce((n, id) => n + O.get(id).price, 0);
      assert.equal(s.coins + spent, 30);
      assert.equal(S.validateV5(s), true);
      assert.equal(new Set(s.hero.outfits).size, s.hero.outfits.length);
      assert.ok(s.hero.worn === null || (s.hero.outfits.includes(s.hero.worn) && O.get(s.hero.worn).gender === O.genderOf(s)), 'worn outfit is owned and fits');
    }
  }
});

test('a save with no hero field at all (not a valid v5) is read as an unchosen girl and never crashes', () => {
  const bare = { coins: 5 };
  assert.equal(O.genderOf(bare), 'girl');
  assert.equal(O.currentSet(bare, ALL), 'girl');
  assert.equal(O.needsPick(bare, ALL), true);
});
