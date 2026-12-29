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
test('layout: a tall room stacks the grids, a wide short room puts them side by side, and a piece is at least 52 px in the room of the smallest phones (4 and 6 pieces)', () => {
  assert.equal(L.plan({ w: 304, h: 380, cols: 2, rows: 2, aspect: 4 / 3 }).mode, 'stacked');
  assert.equal(L.plan({ w: 540, h: 190, cols: 2, rows: 2, aspect: 4 / 3 }).mode, 'side');
  L.countsFor(320, C.COUNTS).forEach((c) => assert.ok(L.plan({ w: 296, h: 300, cols: c.cols, rows: c.rows, aspect: 4 / 3 }).ok, 'count ' + c.n));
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
  S.use('cloth');   // (the jigsaw is the default now)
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

// ---- the jigsaw: tabs and blanks ----
const innerBorders = (cols, rows) => { const out = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { if (c + 1 < cols) out.push([c, r, c + 1, r, 'r', 'l']); if (r + 1 < rows) out.push([c, r, c, r + 1, 'b', 't']); } return out; };
test('model.edges: two neighbours fit (a tab meets a blank), the outer border is flat, for every count', () => {
  C.COUNTS.forEach((c) => [1, 2, 3, 40].forEach((seed) => {
    const s = M.start(c.cols, c.rows, seeded(seed)), E = (col, row) => M.edgesOf(s, col, row);
    innerBorders(c.cols, c.rows).forEach(([c1, r1, c2, r2, a, b]) => {
      const x = E(c1, r1)[a], y = E(c2, r2)[b];
      assert.ok(x === 1 || x === -1, 'inner border is a tab or a blank');
      assert.equal(x + y, 0, 'neighbours (' + c1 + ',' + r1 + ')-(' + c2 + ',' + r2 + ')');
    });
    for (let r = 0; r < c.rows; r++) for (let q = 0; q < c.cols; q++) {
      const e = E(q, r);
      if (q === 0) assert.equal(e.l, 0); if (q === c.cols - 1) assert.equal(e.r, 0);
      if (r === 0) assert.equal(e.t, 0); if (r === c.rows - 1) assert.equal(e.b, 0);
    }
  }));
});
test('model.edges: the same seed gives the same tabs, another seed gives other tabs, the shuffle is not changed by them', () => {
  const a = M.start(4, 3, seeded(7)), b = M.start(4, 3, seeded(7));
  assert.deepEqual(a.edges, b.edges); assert.deepEqual(a.tray, b.tray);
  const seen = new Set(); for (let k = 1; k < 30; k++) seen.add(JSON.stringify(M.start(4, 3, seeded(k)).edges));
  assert.ok(seen.size > 20, 'tabs differ from game to game');
  assert.deepEqual(M.start(3, 3, seeded(5)).tray, M.shuffle(9, seeded(5)));   // the shuffle comes first, so a game's order is what it was
});
const nums = (d) => (d.match(/-?\d+(\.\d+)?/g) || []).map(Number);
test('shape.jigsaw: the clip is a closed path inside its box, a flat piece is a plain square, a tab is d = 0.20 of the smaller side deep', () => {
  S.use('jigsaw');
  const flat = S.look({ w: 100, h: 80, edges: { t: 0, r: 0, b: 0, l: 0 } });
  assert.ok(/^path\("M/.test(flat.clip) && /Z"\)$/.test(flat.clip), flat.clip);
  assert.equal(flat.radius, 0); assert.equal(flat.seam, '');
  assert.ok(flat.pad > 0);
  const n0 = nums(flat.path); n0.forEach((v) => assert.ok(v >= flat.pad - 0.01 && v <= 100 + flat.pad + 0.01 || (v >= flat.pad - 0.01 && v <= 80 + flat.pad + 0.01)));
  const all = S.look({ w: 100, h: 80, edges: { t: 1, r: 1, b: -1, l: -1 } });
  const xs = [], ys = []; const pts = nums(all.path); for (let i = 0; i + 1 < pts.length; i += 2) { xs.push(pts[i]); ys.push(pts[i + 1]); }
  const boxW = 100 + 2 * all.pad, boxH = 80 + 2 * all.pad;
  assert.ok(Math.min(...xs) >= -0.01 && Math.max(...xs) <= boxW + 0.01 && Math.min(...ys) >= -0.01 && Math.max(...ys) <= boxH + 0.01, 'inside the box');
  assert.ok(Math.abs(Math.min(...ys) - (all.pad - 0.2 * 80)) < 1.2, 'the tab on top reaches d = 16 px above the cell');   // (and the right tab reaches 16 px beyond the cell)
  assert.ok(Math.abs(Math.max(...xs) - (all.pad + 100 + 0.2 * 80)) < 1.2);
  assert.ok(all.pad >= 0.2 * 80);
  assert.equal(S.look({ w: 100, h: 80 }).clip, flat.clip, 'no edges given = flat');
});
test('shape.outline: the outline of a place is the string of the piece clip (the dashed knob outline and the cut are one path)', () => {
  S.use('jigsaw');
  [[100, 80, { t: 0, r: 1, b: -1, l: 0 }], [52, 52, { t: 1, r: -1, b: 1, l: -1 }]].forEach(([w, h, e]) => {
    const l = S.look({ w, h, edges: e }), o = S.outline(w, h, e);
    assert.equal(l.clip, 'path("' + o.d + '")'); assert.equal(l.pad, o.pad); assert.equal(l.path, o.d);
  });
  assert.notEqual(S.outline(100, 80, { t: 1, r: 0, b: 0, l: 0 }).d, S.outline(100, 80, { t: -1, r: 0, b: 0, l: 0 }).d);
});
test('shape.jigsaw: a tab and the blank of its neighbour are the same curve (the two pieces tile with no gap)', () => {
  // the right side of the left piece (tab) and the left side of its neighbour (blank), the same points
  S.use('jigsaw'); const w = 90, h = 90;
  const left = S.outline(w, h, { t: 0, r: 1, b: 0, l: 0 }), right = S.outline(w, h, { t: 0, r: 0, b: 0, l: -1 });
  const rightSidePts = (o, dx) => nums(o.d).reduce((a, v, i, arr) => (i % 2 === 0 ? a.concat([[v + dx, arr[i + 1]]]) : a), []);
  const a = rightSidePts(left, 0).filter(([x]) => x > left.pad + w + 0.01).map(([x, y]) => [Math.round((x - left.pad - w) * 10) / 10, Math.round((y - left.pad) * 10) / 10]);
  const b = rightSidePts(right, 0).filter(([x]) => x > right.pad + 0.01 && x < right.pad + 0.2 * w + 0.01).map(([x, y]) => [Math.round((x - right.pad) * 10) / 10, Math.round((y - right.pad) * 10) / 10]);
  assert.ok(a.length >= 3 && b.length >= 3, 'the knob has curve points on both sides');
  const key = (p) => p.join(','); const A = new Set(a.map(key)), B = new Set(b.map(key));
  assert.ok(a.every((p) => B.has(key([p[0], p[1]]))), 'every tab point of the left piece is a blank point of the right piece');
});
test('layout: a piece is at least 52 px on its smaller side (a finger, with the tray piece drawn at .8)', () => {
  assert.equal(L.MIN, 52);
  assert.equal(L.plan({ w: 130, h: 300, cols: 2, rows: 2, aspect: 4 / 3 }).ok, false);   // (65 x 48 cells)
  assert.equal(L.plan({ w: 150, h: 400, cols: 2, rows: 2, aspect: 4 / 3 }).ok, true);   // (74 x 55 cells)
});
// the sizes of the design: the free ground is the window minus 10 px at the sides, the top bar 56 and the box of words 120 (tall) / 75 (low)
const winRooms = (W, H, dlg) => {
  const st = { l: 10, t: 56, r: W - 10, b: H - dlg };
  const m = L.matBox(W, H), box = { l: Math.max(st.l, m.l + 8), t: Math.max(st.t, m.t + 8), r: Math.min(st.r, m.r - 8), b: Math.min(st.b, m.b - 8) };
  const room = (b, wide) => { const r = { w: Math.floor(b.r - b.l), h: Math.floor(b.b - b.t), left: b.l }, row = r.w > r.h * 1.5, out = row && !wide && r.left >= 70; return row ? { w: r.w - (out ? 0 : 64), h: r.h } : { w: r.w, h: r.h - 62 }; };
  return { mat: room(box, false), stage: room(st, true) };
};
test('layout: the core of a piece on the mat / on the whole stage in the six windows is what the design says, now without the 160 px top size (a change of the mat or of MIN shows here)', () => {
  const want = { '390x844': [[117, 139], [104, 123], [78, 92], [78, 92]], '375x667': [[88, 104], [78, 93], [58, 69], [58, 69]], '360x640': [[83, 97], [74, 87], [55, 65], [55, 65]],
    '320x568': [[71, 79], [63, 71], [47, 53], [47, 53]], '667x375': [[81, 107], [72, 95], [54, 71], [54, 71]], '568x320': [[68, 88], [60, 79], [45, 59], [45, 59]] };
  [[390, 844, 120], [375, 667, 120], [360, 640, 120], [320, 568, 120], [667, 375, 75], [568, 320, 75]].forEach(([W, H, dlg]) => {
    const r = winRooms(W, H, dlg);
    C.COUNTS.forEach((c, i) => {
      const a = L.plan({ w: r.mat.w, h: r.mat.h, cols: c.cols, rows: c.rows, aspect: 4 / 3 }).minEdge, b = L.plan({ w: r.stage.w, h: r.stage.h, cols: c.cols, rows: c.rows, aspect: 4 / 3 }).minEdge;
      assert.deepEqual([a, b], want[W + 'x' + H][i], W + 'x' + H + ' count ' + c.n);
    });
  });
});
test('layout.choose: the mat if the core is 52 px, else the whole stage if it is, else the count is not offered; below 340 px wide only 4 and 6', () => {
  const rooms = (W, H, dlg) => winRooms(W, H, dlg);
  const ask = (W, H, dlg, n) => { const c = C.count(n), r = rooms(W, H, dlg); return L.choose({ cols: c.cols, rows: c.rows, aspect: 4 / 3, mat: r.mat, stage: r.stage, winW: W }); };
  assert.equal(ask(390, 844, 120, 12).where, 'mat');
  assert.equal(ask(568, 320, 75, 12).where, 'stage');   // 45 on the mat, 59 on the stage
  assert.equal(ask(568, 320, 75, 4).where, 'mat');
  assert.equal(ask(320, 568, 120, 4).where, 'mat'); assert.equal(ask(320, 568, 120, 6).where, 'mat');
  assert.equal(ask(320, 568, 120, 9).where, null); assert.equal(ask(320, 568, 120, 12).where, null);   // (below 340 px wide: not offered, whatever the room)
  assert.equal(ask(360, 640, 120, 12).where, 'mat');
  assert.deepEqual(L.countsFor(339, C.COUNTS).map((c) => c.n), [4, 6]); assert.deepEqual(L.countsFor(340, C.COUNTS).map((c) => c.n), [4, 6, 9, 12]);
  assert.ok(ask(390, 844, 120, 9).plan.minEdge >= 52);
  assert.equal(L.choose({ cols: 4, rows: 3, aspect: 4 / 3, mat: { w: 100, h: 100 }, stage: { w: 120, h: 100 }, winW: 800 }).where, null);   // a room too small even on the stage
});

test('layout: no top size - a big room gets big pieces (the board and the tray together use the room)', () => {
  const p = L.plan({ w: 1400, h: 760, cols: 4, rows: 3, aspect: 4 / 3 });
  assert.ok(p.cellW > 160, JSON.stringify(p));
  assert.ok(p.totalW >= 0.85 * 1400 || p.totalH >= 0.85 * 760, JSON.stringify(p));
  C.COUNTS.forEach((c) => [[1400, 760], [1100, 600], [1900, 980], [900, 520]].forEach(([w, h]) => {
    const q = L.plan({ w, h, cols: c.cols, rows: c.rows, aspect: 4 / 3 });
    assert.ok(q.totalW <= w && q.totalH <= h && (q.totalW >= 0.85 * w || q.totalH >= 0.85 * h), c.n + ' ' + w + 'x' + h + ' ' + JSON.stringify(q));
  }));
});
test('layout.trayScale: tabs of neighbours never touch and the outer tabs stay inside the tray frame, for every piece size', () => {
  for (let m = 52; m <= 400; m += 4) {
    const sc = L.trayScale(m), d = 0.2 * m;
    assert.ok(sc <= 0.8 && sc >= 0.6, m + ' ' + sc);
    assert.ok(2 * sc * d + 4 <= (1 - sc) * m + 1e-6, 'two facing tabs leave 4 px at m = ' + m);   // (the smaller side; the longer side has more room)
    assert.ok(sc * d + 2 <= ((1 - sc) / 2) * m + 1e-6, 'an outer tab stays 2 px inside the frame at m = ' + m);
  }
});

test('shape.outline: the four sides are paths of their own and make up the outline, so a shared border can be drawn once', () => {
  S.use('jigsaw');
  const strip = (t) => t.replace(/^M[-\d.]+ [-\d.]+/, ''), start = (t) => t.match(/^M[-\d.]+ [-\d.]+/)[0];
  [[100, 80, { t: 0, r: 1, b: -1, l: 0 }], [60, 60, { t: 1, r: -1, b: 1, l: -1 }]].forEach(([w, h, e]) => {
    const o = S.outline(w, h, e);
    assert.deepEqual(Object.keys(o.sides).sort(), ['b', 'l', 'r', 't']);
    assert.equal(start(o.sides.t), start(o.d));
    assert.equal(o.d, start(o.d) + strip(o.sides.t) + strip(o.sides.r) + strip(o.sides.b) + strip(o.sides.l) + 'Z');
  });
  const o = S.outline(100, 80, { t: 0, r: 1, b: 0, l: 0 });
  assert.ok(o.sides.r.length > o.sides.t.length, 'a side with a tab is longer than a flat one');
  assert.equal(S.look({ w: 100, h: 80, edges: { t: 0, r: 1, b: 0, l: 0 } }).sides.r, o.sides.r);
});
