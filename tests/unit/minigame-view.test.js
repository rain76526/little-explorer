'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../../src/minigame/watersort/engine.js');
const V = require('../../src/minigame/watersort/view.js');
const VL = require('../../src/content/voice-lines.js');
require('../../src/content/voice-lines-minigame.js');
const C = require('../../src/minigame/watersort/catalog.js');

const lvl = (bottles) => ({ levelId: 't', seed: 1, capacity: 4, bottles });

test('board: one entry per bottle with its layers, empty and finished flags, and labels that name every layer', () => {
  const s = E.start(lvl([[0, 0, 1], [1, 1, 1, 1], []]));
  const b = V.board(s);
  assert.equal(b.bottles.length, 3);
  assert.deepEqual(b.bottles[0].layers, [0, 0, 1]);
  assert.equal(b.bottles[2].empty, true); assert.equal(b.bottles[1].finished, true); assert.equal(b.bottles[0].finished, false);
  assert.equal(b.bottles[1].full, true);
  assert.match(b.bottles[0].label, /^第1瓶，從上到下：1層.+、2層.+$/);
  assert.equal(b.bottles[2].label, '第3瓶，空瓶');
  assert.match(b.bottles[1].label, /4層/);
});
test('the label reads from the top down and names colour and pattern (not colour alone)', () => {
  const label = V.bottleLabel(0, [3, 5], false);
  assert.ok(label.indexOf(V.layerName(5)) < label.indexOf(V.layerName(3)), 'top layer first');
  assert.ok(V.layerName(0).length > 2 && V.layerName(0) !== '天藍', 'colour name plus pattern name');
});
test('selection shows in the data and in the label; board never changes the state it reads', () => {
  const s = E.tap(E.start(lvl([[0, 1], [1, 0], []])), 0);
  const snap = JSON.stringify(s);
  const b = V.board(s);
  assert.equal(b.bottles[0].selected, true); assert.match(b.bottles[0].label, /已選取$/); assert.equal(b.bottles[1].selected, false);
  assert.equal(JSON.stringify(s), snap);
});
test('undo is available only with history and not after completion; restart only after the first pour or in a dead end', () => {
  let s = E.start(lvl([[0, 0, 0], [0], []]));
  assert.equal(V.board(s).undo.enabled, false); assert.equal(V.board(s).restart.enabled, false);
  s = E.tap(E.tap(s, 1), 0);
  assert.equal(s.status, 'complete');
  assert.equal(V.board(s).undo.enabled, false, 'no undo after the win');
  assert.equal(V.board(s).complete, true);
  const mid = E.tap(E.tap(E.start(lvl([[0, 1], [1, 0], []])), 0), 2);
  assert.equal(V.board(mid).undo.enabled, true); assert.equal(V.board(mid).restart.enabled, true);
  const stuck = E.start(lvl([[0, 1, 0, 1], [1, 0, 1, 0]]));
  assert.equal(V.board(stuck).deadEnd, true); assert.equal(V.board(stuck).restart.enabled, true);
});

test('reaction: every spoken id exists in the voice lines, nothing is ever a mistake, wording never says wrong', () => {
  const states = [E.start(lvl([[0, 1], [1, 0], []]))];
  const evs = [];
  let s = states[0];
  const run = (st, a) => { const n = E.dispatch(st, a); evs.push([n.event, n]); return n; };
  s = run(s, { type: 'select-target', bottle: 1 });
  s = run(s, { type: 'select-source', bottle: 2 });
  s = run(s, { type: 'select-source', bottle: 0 });
  s = run(s, { type: 'select-target', bottle: 1 });
  s = run(s, { type: 'select-target', bottle: 2 });
  s = run(s, { type: 'undo' }); s = run(s, { type: 'undo' }); s = run(s, { type: 'restart' });
  const types = new Set();
  evs.forEach(([ev, n]) => {
    types.add(ev.type);
    const r = V.reaction(ev, n);
    assert.equal(r.mistake, false);
    r.voice.forEach((id) => assert.equal(VL.has(id), true, id));
    assert.equal(/錯|失敗/.test(r.live), false, r.live);
  });
  ['need-source', 'empty-source', 'selected', 'poured', 'undone', 'nothing-to-undo', 'restarted'].forEach((t) => assert.ok(types.has(t), 'covered ' + t));
});
test('reaction: invalid target nudges and speaks the line; need-source speaks tap.source; a pour into a dead end speaks dead-end', () => {
  const s0 = E.start(lvl([[0, 1], [1, 0], []]));
  const inv = E.dispatch(E.dispatch(s0, { type: 'select-source', bottle: 0 }), { type: 'select-target', bottle: 1 });
  assert.deepEqual(V.reaction(inv.event, inv).voice, ['watersort.invalid-target']); assert.equal(V.reaction(inv.event, inv).motion, 'nudge');
  const need = E.dispatch(s0, { type: 'select-target', bottle: 1 });
  assert.deepEqual(V.reaction(need.event, need).voice, ['watersort.tap.source']);
  // a pour that leaves no legal pour at all
  const nearly = E.start(lvl([[1, 2, 2, 1], [0, 1, 1], [1, 1, 1, 1]]));
  assert.equal(nearly.status, 'playing');
  const poured = E.tap(E.tap(nearly, 0), 1);
  assert.equal(poured.event.type, 'poured'); assert.equal(poured.status, 'dead-end');
  assert.deepEqual(V.reaction(poured.event, poured).voice, ['watersort.dead-end']);
});
test('reaction: the winning pour is a win, with no voice from here (the completion line comes from completion())', () => {
  const s = E.tap(E.tap(E.start(lvl([[0, 0, 0], [0], []])), 1), 0);
  const r = V.reaction(s.event, s);
  assert.equal(r.motion, 'win'); assert.deepEqual(r.voice, []);
});

test('completion: first time, new record, again, and not saved for every reason', () => {
  assert.deepEqual(V.completion({ saved: true, firstTime: true, newBest: false }).voice, ['watersort.complete']);
  assert.deepEqual(V.completion({ saved: true, firstTime: false, newBest: true }).voice, ['watersort.new-record']);
  assert.deepEqual(V.completion({ saved: true, firstTime: false, newBest: false }).voice, ['watersort.completed-again']);
  for (const reason of ['quota', 'write-failed', 'verify-failed', 'damaged', 'future', 'read-failed', 'readonly']) {
    const c = V.completion({ saved: false, reason, firstTime: true, newBest: false });
    assert.deepEqual(c.voice, ['watersort.progress-not-saved'], reason); assert.equal(c.notSaved, true);
  }
  assert.deepEqual(V.completion(null).voice, ['watersort.progress-not-saved']);
  assert.equal(V.completion({ saved: true, firstTime: false, newBest: true }).newRecord, true);
});

test('every catalog level starts with a board and labels for every bottle (nothing throws)', () => {
  C.levels().forEach((l) => { const b = V.board(E.start(C.toLevel(l.id))); assert.equal(b.bottles.length, l.bottles); b.bottles.forEach((x) => assert.ok(x.label.length > 3)); });
});

test('a pour is spoken as one layer, and says when the source is still picked up', () => {
  const s0 = E.start({ levelId: 't', seed: 1, capacity: 4, bottles: [[0, 1, 1], [1], [0], []] });
  const a = E.tap(E.tap(s0, 0), 1);
  assert.equal(a.event.type, 'poured'); assert.equal(a.selected, 0);
  assert.equal(V.reaction(a.event, a).live, '從第1瓶倒一格進第2瓶，第1瓶還選著');
  const off = E.config.KEEP_SOURCE_AFTER_POUR; E.config.KEEP_SOURCE_AFTER_POUR = false;
  try { const b = E.tap(E.tap(s0, 0), 1); assert.equal(V.reaction(b.event, b).live, '從第1瓶倒一格進第2瓶'); } finally { E.config.KEEP_SOURCE_AFTER_POUR = off; }
});
