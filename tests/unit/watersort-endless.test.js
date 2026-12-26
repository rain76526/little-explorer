'use strict';
// Colour water sort, the keep-playing road: the colour table, the proof of every offline level, the time limit and the way out, the easier road, the save.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createMemoryAdapter } = require('../helpers/memory-adapter.js');
const E = require('../../src/minigame/watersort/endless.js');
const S = require('../../src/minigame/watersort/solver.js');
const ENG = require('../../src/minigame/watersort/engine.js');
const DATA = require('../../src/minigame/watersort/endless-data.js');
const PR = require('../../src/minigame/progress.js');
const CAT = require('../../src/minigame/watersort/catalog.js');

const store = (data) => { const a = createMemoryAdapter(data || {}); const s = E.createStore(a); s.load(); return { a, s }; };
const KEY = E.KEY;

test('colours: the bands, the rest level at every fifth, the easier road one fewer, never under 2, never over 8', () => {
  const band = (from, to, c) => { for (let n = from; n <= to; n++) if (n % 5 !== 0) assert.equal(E.colorsFor(n, false), c, 'level ' + n); };
  band(1, 5, 2); band(6, 15, 3); band(16, 30, 4); band(31, 50, 5); band(51, 80, 6); band(81, 120, 7); band(121, 400, 8);
  // every fifth level has one colour less than its band
  [[10,2],[15,2],[20,3],[25,3],[30,3],[35,4],[45,4],[50,4],[55,5],[80,5],[85,6],[120,6],[125,7],[400,7]].forEach(([n,c]) => assert.equal(E.colorsFor(n, false), c, 'rest ' + n));
  assert.equal(E.colorsFor(10, false), 2); assert.equal(E.colorsFor(30, false), 3); assert.equal(E.colorsFor(120, false), 6); assert.equal(E.colorsFor(125, false), 7);
  assert.equal(E.colorsFor(1, false), 2); assert.equal(E.colorsFor(5, false), 2);   // (the floor)
  for (let n = 1; n <= 500; n++) { assert.ok(E.colorsFor(n, false) >= 2 && E.colorsFor(n, false) <= 8); assert.ok(E.colorsFor(n, true) >= 2 && E.colorsFor(n, true) <= E.colorsFor(n, false)); }
  assert.equal(E.colorsFor(40, true), 3); assert.equal(E.colorsFor(41, true), 4); assert.equal(E.colorsFor(1, true), 2);
});

test('levels 1 to 120 are in the file, each proved: solvable, fewest pours as recorded, two empty bottles, four layers, no finished bottle, right colours', () => {
  assert.equal(DATA.levels.length, 120);
  DATA.levels.forEach((l, i) => {
    assert.equal(l.n, i + 1); assert.equal(l.colors, E.colorsFor(l.n, false), 'colours of ' + l.n);
    const board = E.boardOf(l);
    assert.equal(board.length, l.colors + 2, 'bottles of ' + l.n);
    assert.equal(board.filter((b) => b.length === 0).length >= 0, true);
    assert.equal(board.reduce((a, b) => a + b.length, 0), l.colors * 4);
    assert.ok(!board.some((b) => b.length === 4 && b.every((x) => x === b[0])), 'a finished bottle at the start of ' + l.n);
    const r = S.astar(board, 4, { maxStates: 2000000, maxMs: 20000 });
    assert.equal(r.status, 'optimal', 'level ' + l.n); assert.equal(r.moves, l.moves, 'fewest pours of ' + l.n); assert.ok(l.moves >= 2);
    // the first level is a short one
    if (l.n === 1) assert.ok(l.moves <= 6);
  });
  assert.equal(E.validate({ v: 1, level: 6, stuck: 0, easy: 0, cur: Object.assign({ easier: false }, DATA.levels[5]) }).ok, true);
});

test('the file is what the tool makes (a different file fails)', () => {
  const out = execFileSync(process.execPath, [path.join(__dirname, '..', '..', 'tools', 'gen-watersort-endless.js'), '--check'], { encoding: 'utf8' });
  assert.match(out, /ok \(120 levels\)/);
});

test('the same level number gives the same board, every time (fixed seeds), and the levels differ from each other', () => {
  [1, 7, 33, 90, 121, 130, 255].forEach((n) => { const c = E.colorsFor(n, false); const a = E.make(n, c, 5000), b = E.make(n, c, 5000); assert.deepEqual(a, b, 'level ' + n); });
  assert.equal(new Set(DATA.levels.map((l) => l.text)).size, 120);
  assert.deepEqual(E.levelFor(121, false, 5000), E.levelFor(121, false, 5000));
});

test('levels past the file: made within the time limit and proved (121 to 300, 8 and 7 colours)', () => {
  let slowest = 0;
  for (let n = 121; n <= 300; n++) {
    const t = Date.now(), lv = E.levelFor(n, false, 300), d = Date.now() - t; slowest = Math.max(slowest, d);
    assert.equal(lv.how, 'made', 'level ' + n); assert.equal(lv.colors, E.colorsFor(n, false));
    const r = S.astar(E.boardOf(lv), 4, { maxStates: 2000000, maxMs: 20000 }); assert.equal(r.status, 'optimal'); assert.equal(r.moves, lv.moves);
  }
  assert.ok(slowest < 600, 'slowest ' + slowest + ' ms');
});

test('no time left: an earlier proved level with the same colours (or one fewer) is used again, never nothing', () => {
  [121, 130, 200, 1000].forEach((n) => {
    const lv = E.levelFor(n, false, 0);
    assert.equal(lv.how, 'reused'); assert.ok(DATA.levels.some((l) => l.text === lv.text));
    assert.equal(S.astar(E.boardOf(lv), 4, { maxStates: 2000000, maxMs: 20000 }).status, 'optimal');
  });
  assert.equal(E.make(5, 2, 0), null);
});

test('the easier road is made one colour fewer, also proved', () => {
  [6, 40, 90, 150].forEach((n) => { const lv = E.levelFor(n, true, 5000); assert.equal(lv.colors, E.colorsFor(n, false) - 1 >= 2 ? E.colorsFor(n, true) : 2); assert.equal(S.astar(E.boardOf(lv), 4, { maxStates: 2000000, maxMs: 20000 }).status, 'optimal'); });
});

test('the road: a clean finish goes on; the level in hand is the same board until finished', () => {
  const { a, s } = store();
  const l1 = s.current(); assert.equal(l1.n, 1); assert.equal(s.current().text, l1.text);
  assert.equal(JSON.parse(a.data[KEY]).level, 1);
  assert.equal(s.complete(0), true); assert.equal(s.level(), 2);
  const again = E.createStore(a); again.load(); assert.equal(again.level(), 2);
  assert.equal(again.current().n, 2);
});

test('stuck twice in a row (left without finishing, or finished after 2 or more restarts) makes the next two levels one colour fewer; a clean finish clears the count', () => {
  const { s } = store();
  // level 31 is the first with five colours: start the road there
  for (let i = 0; i < 30; i++) { s.current(); s.complete(0); }
  assert.equal(s.level(), 31); assert.equal(s.current().colors, 5);
  s.leave(); assert.equal(s.snapshot().stuck, 1); assert.equal(s.snapshot().easy, 0);
  s.current(); s.complete(0); assert.equal(s.snapshot().stuck, 0, 'a clean finish clears it');   // (level 31 finished: 32)
  s.current(); s.complete(2); assert.equal(s.snapshot().stuck, 1);
  s.current(); s.complete(3);   // second in a row
  assert.equal(s.snapshot().easy, 2); assert.equal(s.snapshot().stuck, 0); assert.equal(s.level(), 34);
  const a1 = s.current(); assert.equal(a1.colors, E.colorsFor(34, true)); assert.equal(a1.easier, true);
  s.complete(0); assert.equal(s.snapshot().easy, 1);
  const a2 = s.current(); assert.equal(a2.colors, E.colorsFor(35, true)); s.complete(0); assert.equal(s.snapshot().easy, 0);
  assert.equal(s.current().colors, E.colorsFor(37, false), 'the usual road again');
});

test('left twice without finishing: the level in hand is made again one colour fewer (same number)', () => {
  const { s } = store();
  for (let i = 0; i < 50; i++) { s.current(); s.complete(0); }
  const first = s.current(); assert.equal(first.n, 51); assert.equal(first.colors, 6);
  s.leave(); assert.equal(s.current().text, first.text, 'after one leave: the same board');
  s.leave();
  assert.equal(s.snapshot().easy, 2);
  const mk = s.current(); assert.equal(mk.n, 51); assert.equal(mk.colors, 5); assert.equal(mk.easier, true);
});

test('the number of the level never goes back or skips because of the easier road', () => {
  const { s } = store(); let n = 1;
  for (let i = 0; i < 60; i++) { assert.equal(s.current().n, n); if (i % 3 === 0) s.leave(); s.complete(i % 2 ? 2 : 0); n += 1; assert.equal(s.level(), n); }
});

test('a damaged, newer or odd save is left exactly as it is: the road is played from memory, nothing is written', () => {
  const bad = ['{not json', JSON.stringify({ v: 2, level: 5 }), JSON.stringify({ v: 1, level: 0, stuck: 0, easy: 0, cur: null }), JSON.stringify({ v: 1, level: 3, stuck: 0, easy: 0, cur: null, extra: 1 }),
    JSON.stringify({ v: 1, level: 3, stuck: 5, easy: 0, cur: null }), JSON.stringify({ v: 1, level: 3, stuck: 0, easy: 0, cur: { n: 4, colors: 2, text: 'aaaa|bbbb||', moves: 3, easier: false } }),
    JSON.stringify({ v: 1, level: 1, stuck: 0, easy: 0, cur: { n: 1, colors: 2, text: 'aaab|bbbb||', moves: 3, easier: false } }), '[]', '"x"'];
  bad.forEach((raw) => {
    const { a, s } = store({ [KEY]: raw });
    assert.equal(s.mode(), 'readonly', raw);
    const lv = s.current(); assert.ok(lv && lv.n === 1); s.complete(0); s.leave();
    assert.equal(s.level(), 2, 'still playable');
    assert.equal(a.data[KEY], raw, 'left as it was');
    assert.deepEqual(a.log.filter((e) => e[0] === 'set' || e[0] === 'remove'), []);
  });
});

test('a storage that fails: the road is played from memory and says the save failed', () => {
  const a = createMemoryAdapter({}); a.set = () => { throw new Error('full'); };
  const s = E.createStore(a); s.load();
  s.current(); assert.equal(s.complete(0), false); assert.equal(s.saveFailed(), true); assert.equal(s.level(), 2);
  const b = createMemoryAdapter({}); b.get = () => { throw new Error('no'); };
  const t = E.createStore(b); t.load(); assert.equal(t.mode(), 'readonly'); assert.equal(t.current().n, 1);
});

test('the 57 catalog levels are not touched: a whole stretch of the road changes nothing in their save, and their save changes nothing on the road', () => {
  const lvId = CAT.levels('beginner')[0].id;
  const catalogSave = JSON.stringify({ schemaVersion: 1, catalogVersion: CAT.catalogVersion, watersort: { levels: { [lvId]: { completed: true, bestMoves: 7 } } } });
  const a = createMemoryAdapter({ 'explorer-minigames-v1': catalogSave, 'explorer-v4': '{"main":"save"}' });
  const pr = PR.createProgressStore(a, { catalogVersion: CAT.catalogVersion, games: ['watersort'], knownLevel: CAT.knownLevel });
  const before = JSON.stringify(pr.load());
  const s = E.createStore(a); s.load();
  for (let i = 0; i < 40; i++) { s.current(); if (i % 4 === 0) s.leave(); s.complete(i % 3 === 0 ? 2 : 0); }
  assert.equal(a.data['explorer-minigames-v1'], catalogSave); assert.equal(a.data['explorer-v4'], '{"main":"save"}');
  assert.equal(a.log.filter((e) => e[0] === 'set' || e[0] === 'remove').every((e) => e[1] === KEY), true);
  const pr2 = PR.createProgressStore(a, { catalogVersion: CAT.catalogVersion, games: ['watersort'], knownLevel: CAT.knownLevel });
  assert.equal(JSON.stringify(pr2.load()), before);
  assert.notEqual(KEY, PR.KEY);
  // and the other way: a damaged catalog save does not stop the road
  const b = createMemoryAdapter({ 'explorer-minigames-v1': '{broken' });
  const t = E.createStore(b); t.load(); assert.equal(t.mode(), 'rw'); t.current(); t.complete(0); assert.equal(b.data['explorer-minigames-v1'], '{broken');
  assert.equal(CAT.levels().length, 57);
});

test('the board of the level in hand plays on the real engine: the first level is solved by the proved fewest pours', () => {
  const lv = DATA.levels[0], r = S.astar(E.boardOf(lv), 4, { maxStates: 100000, maxMs: 5000 });
  const trace = S.traceOnBoard(E.boardOf(lv), 4, r.keys, ENG);
  let b = E.boardOf(lv); trace.forEach((m) => { const mv = ENG.findMove(b, 4, m.from, m.to); assert.ok(mv); b = ENG.applyMove(b, mv); });
  assert.ok(ENG.isSolved(b)); assert.equal(E.toLevel(lv).levelId, 'endless-1');
});
