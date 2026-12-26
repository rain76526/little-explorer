'use strict';
// The puzzle: its pictures and counts (catalog), its rules (model), where things go (layout), the look of a piece (shape) and what it remembers (progress).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const C = require('../../src/minigame/puzzle/catalog.js');
const M = require('../../src/minigame/puzzle/model.js');
const L = require('../../src/minigame/puzzle/layout.js');
const S = require('../../src/minigame/puzzle/shape.js');
const P = require('../../src/minigame/puzzle/progress.js');
const root = path.resolve(__dirname, '..', '..');
const seeded = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

test('catalog: counts are 4, 6, 9, 12 with fixed grids', () => {
  assert.deepEqual(C.COUNTS.map((c) => [c.n, c.cols, c.rows]), [[4, 2, 2], [6, 3, 2], [9, 3, 3], [12, 4, 3]]);
  C.COUNTS.forEach((c) => assert.equal(c.cols * c.rows, c.n));
  assert.equal(C.count(9).cols, 3); assert.equal(C.count(5), null);
});
test('catalog: every picture file exists, ids are unique, the village is free and every other one names a chapter of the main story', () => {
  const ids = new Set(); const S2 = require('../../src/content/stories.js');
  C.PICTURES.forEach((p) => {
    assert.ok(!ids.has(p.id)); ids.add(p.id);
    assert.ok(fs.existsSync(path.join(root, p.src)), p.src);
    assert.ok(fs.existsSync(path.join(root, p.thumb)), p.thumb);
    assert.ok(p.nat > 1);
    if (!p.standIn) assert.ok(fs.statSync(path.join(root, p.thumb)).size <= 25 * 1024, 'thumb too big: ' + p.thumb);   // 25 KB at most, the list loads eight of them
    if (p.girl) { assert.ok(fs.existsSync(path.join(root, p.girl.src)), p.girl.src); assert.ok(fs.existsSync(path.join(root, p.girl.thumb)), p.girl.thumb); }
    if (p.chapterId !== null) assert.ok(S2.MAINLINE.some((e) => e.chapterId === p.chapterId), p.chapterId);
  });
  assert.equal(C.picture('village').chapterId, null);
  assert.deepEqual(S2.MAINLINE.map((e) => e.chapterId).filter((c) => !C.PICTURES.some((p) => p.chapterId === c)), []);   // every chapter has its picture
});
test('catalog.list: unreleased chapters are not listed, released ones are open only when done', () => {
  const l = C.list((c) => c === 'ch01' || c === 'ch02', (c) => c === 'ch01');
  assert.deepEqual(l.map((e) => [e.id, e.open]), [['village', true], ['ch01', true], ['ch02', false]]);
  assert.deepEqual(C.list(() => false, () => true).map((e) => e.id), ['village']);
});
test('model: a shuffle is a permutation and never the solved order', () => {
  for (let n of [4, 6, 9, 12]) for (let seed = 1; seed < 60; seed++) {
    const a = M.shuffle(n, seeded(seed));
    assert.deepEqual([...a].sort((x, y) => x - y), [...Array(n).keys()]);
    assert.ok(a.some((v, k) => v !== k));
  }
  assert.ok(M.shuffle(4, () => 0).some((v, k) => v !== k));   // a generator that gives the identity
});
test('model: the right cell holds, a wrong cell changes nothing but the miss count', () => {
  const s = M.start(2, 2, seeded(3));
  const before = JSON.stringify([s.tray, s.board]);
  const r = M.place(s, 0, 1);
  assert.equal(r.ok, false); assert.equal(r.reason, 'wrong');
  assert.equal(JSON.stringify([s.tray, s.board]), before);
  assert.equal(M.missedTwice(s, 0), false);
  M.place(s, 0, 2); assert.equal(M.missedTwice(s, 0), true);
  const ok = M.place(s, 0, 0); assert.equal(ok.ok, true); assert.equal(s.board[0], 0); assert.equal(s.tray.includes(0), false);
  assert.equal(M.place(s, 0, 0).reason, 'placed');
  assert.equal(M.place(s, 1, 0).reason, 'filled');
  assert.equal(M.place(s, 9, 0).reason, 'range'); assert.equal(M.place(s, 1, -1).reason, 'range');
});
test('model: all pieces placed is done, for every count', () => {
  C.COUNTS.forEach((c) => {
    const s = M.start(c.cols, c.rows, seeded(c.n));
    assert.equal(M.isDone(s), false);
    let last; for (let k = 0; k < c.n; k++) last = M.place(s, k, k);
    assert.equal(last.done, true); assert.equal(M.isDone(s), true); assert.deepEqual(M.cellsFree(s), []); assert.deepEqual(M.piecesLeft(s), []);
  });
});
test('layout: the board is 4:3, pieces are whole pixels and the plan fits the room', () => {
  C.COUNTS.forEach((c) => [[304, 380], [374, 640], [540, 190], [980, 600]].forEach(([w, h]) => {
    const p = L.plan({ w, h, cols: c.cols, rows: c.rows, aspect: C.ASPECT });
    assert.ok(p.totalW <= w && p.totalH <= h, JSON.stringify([c.n, w, h, p]));
    assert.ok(Math.abs(p.boardW / p.boardH - 4 / 3) < 0.06, JSON.stringify(p));
    assert.equal(p.cellW, Math.round(p.cellW)); assert.equal(p.cellH, Math.round(p.cellH));
  }));
});
test('layout: a tall room stacks the grids, a wide short room puts them side by side, and a piece is at least 44 px in the rooms of the four phones', () => {
  assert.equal(L.plan({ w: 304, h: 380, cols: 2, rows: 2, aspect: 4 / 3 }).mode, 'stacked');
  assert.equal(L.plan({ w: 540, h: 190, cols: 2, rows: 2, aspect: 4 / 3 }).mode, 'side');
  C.COUNTS.forEach((c) => assert.ok(L.plan({ w: 296, h: 300, cols: c.cols, rows: c.rows, aspect: 4 / 3 }).ok, 'count ' + c.n));
});
test('layout.cut: the picture covers the board from the middle and the pieces tile it', () => {
  const o = { boardW: 300, boardH: 225, nat: 1.5, cellW: 100, cellH: 75 };
  const a = L.cut(Object.assign({ col: 0, row: 0 }, o)), b = L.cut(Object.assign({ col: 1, row: 0 }, o));
  assert.equal(a.size, '337.5px 225px');
  assert.equal(parseFloat(b.pos) - parseFloat(a.pos), -100);
  const exact = L.cut({ boardW: 300, boardH: 225, nat: 4 / 3, cellW: 150, cellH: 112, col: 0, row: 0 });
  assert.equal(exact.pos, '0px 0px');
});
test('shape: the cloth look has a rounded corner and a white seam; a new shape can replace it', () => {
  const l = S.look({ w: 80, h: 60 });
  assert.ok(l.radius >= 3 && /#fff/.test(l.seam));
  S.register('test-knob', { look: () => ({ radius: 0, seam: 'none', clip: 'polygon(0 0)' }) });
  S.use('test-knob'); assert.equal(S.look({ w: 1, h: 1 }).clip, 'polygon(0 0)');
  S.use('cloth'); assert.equal(S.current(), 'cloth');
});
test('progress: marks are kept, sorted, de-duplicated; broken text reads as nothing; a storage that cannot write still works', () => {
  const mem = {}; const st = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = v; } };
  const p = P.create(st);
  assert.deepEqual(p.doneOf('ch01'), []);
  p.mark('ch01', 9); p.mark('ch01', 4); p.mark('ch01', 9);
  assert.deepEqual(p.doneOf('ch01'), [4, 9]);
  assert.deepEqual(P.create(st).doneOf('ch01'), [4, 9]);   // read back
  assert.equal(p.mark('ch01', 5), false); assert.equal(p.mark('Bad Id', 4), false);
  ['', 'nope', '{"v":2,"done":{}}', '{"v":1,"done":[1]}', '{"v":1,"done":{"ch01":"x"}}', '{"v":1,"done":{"ch01":[7,4,4]}}'].forEach((t) => {
    const q = P.create({ getItem: () => t, setItem() {} });
    assert.ok(Array.isArray(q.doneOf('ch01')));
  });
  assert.deepEqual(P.create({ getItem: () => '{"v":1,"done":{"ch01":[7,4,4,12]}}', setItem() {} }).doneOf('ch01'), [4, 12]);
  const w = P.create({ getItem: () => null, setItem() { throw new Error('full'); } });
  assert.equal(w.mark('ch02', 6), true); assert.deepEqual(w.doneOf('ch02'), [6]); assert.equal(w.saves(), false);
  assert.deepEqual(P.create(null).doneOf('x'), []);
});
test('layout.gridFit: eight pictures fit a short wide room and a tall narrow one, tiles 4:3', () => {
  const a = L.gridFit(8, 540, 180, 4 / 3, 8), b = L.gridFit(8, 296, 330, 4 / 3, 8);
  [a, b].forEach((g) => { assert.ok(g.cols * g.rows >= 8); assert.ok(Math.abs(g.tileW / g.tileH - 4 / 3) < 0.05); });
  assert.ok(a.cols * a.tileW + (a.cols - 1) * 8 <= 540 && a.rows * a.tileH + (a.rows - 1) * 8 <= 180);
  assert.ok(b.cols * b.tileW + (b.cols - 1) * 8 <= 296 && b.rows * b.tileH + (b.rows - 1) * 8 <= 330);
  assert.ok(a.tileW >= 64 && b.tileW >= 64);
  assert.deepEqual([L.gridFit(4, 300, 300, 4 / 3, 8).cols, L.gridFit(1, 300, 300, 4 / 3, 8).cols], [2, 1]);
});
test('catalog.srcFor: a girl explorer gets the girl picture where there is one, else the same one', () => {
  const v = C.picture('village'); assert.match(C.srcFor(v, 'girl'), /village-girl/); assert.match(C.thumbFor(v, 'girl'), /village-girl\.thumb/); assert.equal(C.srcFor(v, 'boy'), v.src); assert.equal(C.thumbFor(v, 'boy'), v.thumb);
  assert.equal(C.srcFor(C.picture('ch02'), 'girl'), C.picture('ch02').src);   // only the village shows the explorer
  assert.equal(C.srcFor({ src: 'a', girl: { src: 'b', thumb: 't' } }, 'girl'), 'b'); assert.equal(C.srcFor({ src: 'a', girl: null }, 'girl'), 'a');
});
