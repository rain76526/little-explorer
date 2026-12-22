'use strict';
// The rules of colour water sort (engine.js). Bottles are listed bottom first.
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../../src/minigame/watersort/engine.js');

const lvl = (bottles, cap) => ({ levelId: 't', seed: 1, capacity: cap || 4, bottles });
const mv = (bottles, from, to, cap) => E.findMove(bottles, cap || 4, from, to);

test('one pour moves exactly one layer: onto an empty bottle or onto the same colour, even from a run of several', () => {
  assert.deepEqual(mv([[0, 1, 1], []], 0, 1), { from: 0, to: 1, amount: 1 });
  assert.deepEqual(mv([[0, 1, 1], [1]], 0, 1), { from: 0, to: 1, amount: 1 });
  assert.deepEqual(E.applyMove([[0, 1, 1], [1]], mv([[0, 1, 1], [1]], 0, 1)), [[0, 1], [1, 1]]);
  assert.deepEqual(E.applyMove([[0, 1, 1, 1], [1, 1, 1]], mv([[0, 1, 1, 1], [1, 1, 1]], 0, 1)), [[0, 1, 1], [1, 1, 1, 1]]);
});
test('a run of three layers takes three pours, and every legal move of every board has amount 1', () => {
  let b = [[0, 1, 1, 1], [], [1]];
  for (let k = 0; k < 3; k++) b = E.applyMove(b, mv(b, 0, 2));
  assert.deepEqual(b, [[0], [], [1, 1, 1, 1]]);
  [[[0, 1, 1], []], [[0, 0, 1], [0, 1, 1], []], [[0, 1, 1, 1], [1, 1, 1]]].forEach((board) => E.legalMoves(board, 4).forEach((m) => assert.equal(m.amount, 1)));
});
test('not legal: different colour on top, full target, empty source, same bottle', () => {
  assert.equal(mv([[0], [1]], 0, 1), null);
  assert.equal(mv([[0], [0, 0, 0, 0]], 0, 1), null);
  assert.equal(mv([[], [0]], 0, 1), null);
  assert.equal(mv([[0], [0]], 0, 0), null);
});
test('legalMoves is exactly the set of legal pours', () => {
  const b = [[0, 1], [1, 0], [0, 1, 1], []];
  const all = E.legalMoves(b, 4).map((m) => m.from + '>' + m.to).sort();
  const brute = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (i !== j && E.findMove(b, 4, i, j)) brute.push(i + '>' + j);
  assert.deepEqual(all, brute.sort());
  assert.equal(E.legalMoves(b, 4).every((m) => m.amount >= 1), true);
});
test('isSolved: mixed, one colour not full, split over two bottles, all empty, finished', () => {
  assert.equal(E.isSolved([[0, 1], [1, 0], []]), false);
  assert.equal(E.isSolved([[0, 0, 0], [1, 1, 1, 1], []]), true, 'a colour in one bottle is solved even when not full (colour totals are the level\'s business)');
  assert.equal(E.isSolved([[0, 0], [0, 0], [1, 1, 1, 1]]), false, 'a colour split over two bottles is not solved');
  assert.equal(E.isSolved([[], [], []]), true);
  assert.equal(E.isSolved([[0, 0, 0, 0], [1, 1, 1, 1], [], []]), true);
});

test('start: not solved, no moves, nothing selected', () => {
  const s = E.start(lvl([[0, 1], [1, 0], []]));
  assert.equal(s.status, 'playing'); assert.equal(s.moves, 0); assert.equal(s.selected, null); assert.deepEqual(s.history, []);
});
function withKeep(value, fn) { const old = E.config.KEEP_SOURCE_AFTER_POUR; E.config.KEEP_SOURCE_AFTER_POUR = value; try { fn(); } finally { E.config.KEEP_SOURCE_AFTER_POUR = old; } }
test('tap source then target pours one layer, counts one move; the source stays picked up (default)', () => {
  assert.equal(E.config.KEEP_SOURCE_AFTER_POUR, true, 'the shipped default');
  let s = E.start(lvl([[0, 1], [1, 0], []]));
  s = E.dispatch(s, { type: 'select-source', bottle: 0 });
  assert.equal(s.selected, 0); assert.equal(s.event.type, 'selected');
  s = E.dispatch(s, { type: 'select-target', bottle: 2 });
  assert.equal(s.event.type, 'poured'); assert.equal(s.event.amount, 1); assert.equal(s.moves, 1);
  assert.equal(s.selected, 0); assert.equal(s.carried, true);
  assert.deepEqual(s.bottles, [[0], [1, 0], [1]]);
});
test('KEEP_SOURCE_AFTER_POUR off: the selection is cleared after each pour', () => {
  withKeep(false, () => {
    let s = E.start(lvl([[0, 1], [1, 0], []]));
    s = E.tap(E.tap(s, 0), 2);
    assert.equal(s.event.type, 'poured'); assert.equal(s.selected, null); assert.equal(s.carried, false);
  });
});
test('kept source: the next tap is the next target; pouring the whole run takes one tap per layer', () => {
  let s = E.start(lvl([[0, 1, 1, 1], [], [1], [0]]));
  s = E.tap(s, 0);
  for (let k = 0; k < 3; k++) { s = E.tap(s, 2); assert.equal(s.event.type, 'poured'); assert.equal(s.selected, 0); }
  assert.deepEqual(s.bottles, [[0], [], [1, 1, 1, 1], [0]]);
  assert.equal(s.moves, 3);
});
test('kept source is let go when it is empty, when the level is complete, and by undo / restart', () => {
  let s = E.start(lvl([[0], [], [0, 0, 1], [1, 1]]));
  s = E.tap(E.tap(s, 0), 1);              // the only layer: the source is empty now
  assert.equal(s.selected, null); assert.equal(s.carried, false);
  let w = E.start(lvl([[0, 0, 0], [0], []]));
  w = E.tap(E.tap(w, 1), 0);
  assert.equal(w.status, 'complete'); assert.equal(w.selected, null);
  let fin = E.tap(E.tap(E.start(lvl([[0, 0, 0], [1, 0]])), 1), 0);   // the last pour leaves a non-empty source, and the level is done
  assert.equal(fin.status, 'complete'); assert.deepEqual(fin.bottles, [[0, 0, 0, 0], [1]]); assert.equal(fin.selected, null); assert.equal(fin.carried, false);
  let u = E.tap(E.tap(E.start(lvl([[0, 1], [1, 0], []])), 0), 2);
  assert.equal(u.selected, 0);
  u = E.dispatch(u, { type: 'undo' });
  assert.equal(u.selected, null); assert.equal(u.carried, false);
  u = E.tap(E.tap(u, 0), 2);
  u = E.dispatch(u, { type: 'restart' });
  assert.equal(u.selected, null); assert.equal(u.carried, false);
});
test('kept source: tapping another bottle with water that cannot take the pour picks it as the new source; an empty bottle does not', () => {
  let s = E.start(lvl([[0, 1], [1, 0], [], [0, 0]]));
  s = E.tap(E.tap(s, 0), 2);              // source 0 kept, now [0]
  assert.equal(s.selected, 0);
  const t = E.tap(s, 1);                  // [1,0] top is 0: it can take the layer, so it is a pour, not a switch
  assert.equal(t.event.type, 'poured');
  let s2 = E.start(lvl([[0, 1], [0, 1], [], [1, 1]]));
  s2 = E.tap(E.tap(s2, 0), 3);            // [1,1,1] kept source 0 = [0]
  assert.equal(s2.selected, 0);
  const sw = E.tap(s2, 1);                // bottle 1 top is 1, cannot take a 0: picked as the new source
  assert.equal(sw.event.type, 'selected'); assert.equal(sw.selected, 1); assert.equal(sw.carried, false); assert.equal(sw.moves, s2.moves);
  const bad = E.tap(sw, 0);               // a deliberately chosen source: a wrong target is just invalid
  assert.equal(bad.event.type, 'invalid-target'); assert.equal(bad.selected, 1);
});
test('wrong taps change nothing: empty source, target with no source, invalid target, same bottle', () => {
  const s0 = E.start(lvl([[0, 1], [1, 0], []]));
  let s = E.dispatch(s0, { type: 'select-source', bottle: 2 });
  assert.equal(s.event.type, 'empty-source'); assert.deepEqual(s.bottles, s0.bottles); assert.equal(s.moves, 0);
  s = E.dispatch(s0, { type: 'select-target', bottle: 1 });
  assert.equal(s.event.type, 'need-source'); assert.equal(s.moves, 0);
  s = E.dispatch(E.dispatch(s0, { type: 'select-source', bottle: 0 }), { type: 'select-target', bottle: 1 });
  assert.equal(s.event.type, 'invalid-target'); assert.equal(s.moves, 0); assert.deepEqual(s.bottles, s0.bottles); assert.equal(s.history.length, 0);
  s = E.dispatch(E.dispatch(s0, { type: 'select-source', bottle: 0 }), { type: 'select-source', bottle: 0 });
  assert.equal(s.event.type, 'deselected'); assert.equal(s.selected, null);
  s = E.dispatch(E.dispatch(s0, { type: 'select-source', bottle: 0 }), { type: 'select-target', bottle: 0 });
  assert.equal(s.event.type, 'deselected');
});
test('dispatch never changes the state it was given', () => {
  const s0 = E.start(lvl([[0, 1], [1, 0], []]));
  const snap = JSON.stringify(s0);
  E.dispatch(E.dispatch(s0, { type: 'select-source', bottle: 0 }), { type: 'select-target', bottle: 2 });
  E.dispatch(s0, { type: 'restart' });
  assert.equal(JSON.stringify(s0), snap);
});
test('undo goes back through every position exactly; at the start there is nothing to undo', () => {
  let s = E.start(lvl([[0, 1, 0], [1, 0, 1], [0, 1], []]));
  const seen = [JSON.stringify(s.bottles)];
  for (const [a, b] of [[0, 3], [1, 0], [2, 1]]) {
    const mvv = E.findMove(s.bottles, 4, a, b);
    if (!mvv) continue;
    s = E.tap(E.tap(s, a), b);
    seen.push(JSON.stringify(s.bottles));
  }
  assert.ok(seen.length >= 3);
  for (let i = seen.length - 2; i >= 0; i--) {
    s = E.dispatch(s, { type: 'undo' });
    assert.equal(JSON.stringify(s.bottles), seen[i]);
    assert.equal(s.moves, i);
  }
  s = E.dispatch(s, { type: 'undo' });
  assert.equal(s.event.type, 'nothing-to-undo'); assert.equal(s.moves, 0);
});
test('restart: the very same start board, no history, no moves', () => {
  let s = E.start(lvl([[0, 1], [1, 0], []]));
  s = E.tap(E.tap(s, 0), 2);
  s = E.dispatch(s, { type: 'restart' });
  assert.deepEqual(s.bottles, [[0, 1], [1, 0], []]); assert.equal(s.moves, 0); assert.deepEqual(s.history, []); assert.equal(s.selected, null);
});
test('the engine decides the win: the last pour makes status complete, then nothing more happens', () => {
  let s = E.start(lvl([[0, 0, 0], [0], []]));
  assert.equal(s.status, 'playing');
  s = E.tap(E.tap(s, 1), 0);
  assert.equal(s.status, 'complete');
  const after = E.tap(s, 0);
  assert.equal(after.event.type, 'ignored'); assert.equal(after.moves, s.moves);
});
test('dead end: shown only when there is no legal pour at all, and not when one exists', () => {
  // two full bottles of different colours and nothing else: no legal move, not solved
  const stuck = E.start(lvl([[0, 1, 0, 1], [1, 0, 1, 0]]));
  assert.equal(stuck.status, 'dead-end');
  assert.equal(E.legalMoves(stuck.bottles, 4).length, 0);
  // one legal move exists far from the selected pair: still playing
  const ok = E.start(lvl([[0, 1, 0, 1], [1, 0, 1, 0], [], [0]]));
  assert.equal(ok.status, 'playing');
});
test('from a dead end both undo (when there is history) and restart still work', () => {
  const stuck = E.start(lvl([[0, 1, 0, 1], [1, 0, 1, 0]]));
  const withHistory = Object.assign({}, stuck, { history: [[[0, 1, 0], [1, 0, 1, 0], [1]]], moves: 1 });
  const undone = E.dispatch(withHistory, { type: 'undo' });
  assert.deepEqual(undone.bottles, [[0, 1, 0], [1, 0, 1, 0], [1]]); assert.equal(undone.moves, 0); assert.equal(undone.status, 'playing');
  const again = E.dispatch(stuck, { type: 'restart' });
  assert.equal(again.status, 'dead-end'); assert.equal(again.moves, 0);
});
