'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../../src/ui/dialogue.js');

// a clock and a voice we control: play() records the call, the test decides when it is done
function rig(opts) {
  opts = opts || {};
  let now = 0, seq = 0; const timers = new Map();
  const played = [], stops = [], log = [];
  const env = {
    setTimeout: (fn, ms) => { const id = ++seq; timers.set(id, { at: now + ms, fn }); return id; },
    clearTimeout: (id) => timers.delete(id),
    play: (ids, o) => { const call = { ids, o }; played.push(call); return { via: opts.via || 'audio' }; },
    stop: () => stops.push(now),
    textOf: (id) => ({ a: '一二三', b: '四五', long: 'x'.repeat(100) }[id] || ''),
    hidden: () => !!opts.hidden && opts.hidden()
  };
  const advance = (ms) => { const end = now + ms; for (;;) { let next = null; timers.forEach((t, id) => { if (t.at <= end && (!next || t.at < next.t.at)) next = { id, t }; }); if (!next) break; now = next.t.at; timers.delete(next.id); next.t.fn(); } now = end; };
  const d = D.create(env);
  const hooks = { onLine: (i, l) => log.push('line' + i), onEnd: () => log.push('end') };
  return { d, played, stops, log, advance, hooks, timers };
}

test('the first line is shown and said at once; the next one follows by itself after the voice ends and a short pause', () => {
  const r = rig(); r.d.start([{ ids: ['a'] }, { id: 'b' }], r.hooks);
  assert.deepEqual(r.log, ['line0']);
  assert.deepEqual(r.played.map((p) => p.ids), [['a']]);
  r.played[0].o.onDone('audio');
  assert.deepEqual(r.log, ['line0'], 'not yet: the pause');
  r.advance(D.GAP_MS - 1); assert.deepEqual(r.log, ['line0']);
  r.advance(1); assert.deepEqual(r.log, ['line0', 'line1']);
  assert.deepEqual(r.played.map((p) => p.ids), [['a'], ['b']], 'a single id is said as a list of one');
  r.played[1].o.onDone('speech'); r.advance(D.GAP_MS);
  assert.deepEqual(r.log, ['line0', 'line1', 'end']);
  assert.equal(r.d.state().running, false);
});

test('nothing moves on while a line is still being said (a long voice does not time out)', () => {
  const r = rig(); r.d.start([{ ids: ['a'] }, { ids: ['b'] }], r.hooks);
  r.advance(60000);
  assert.deepEqual(r.log, ['line0']);
});

test('a line with no voice stays as long as its words need, then the next follows', () => {
  const r = rig({ via: 'none' }); r.d.start([{ ids: ['a'] }, { ids: ['b'] }], r.hooks);   // 3 characters: 600 + 450 = 1050 -> at least 1200
  r.advance(1199); assert.deepEqual(r.log, ['line0']);
  r.advance(1); assert.deepEqual(r.log, ['line0'], 'then the pause');
  r.advance(D.GAP_MS); assert.deepEqual(r.log, ['line0', 'line1']);
  const q = rig({ via: 'none' }); q.d.start([{ ids: ['long'] }, { ids: ['b'] }], q.hooks);
  q.advance(D.MAX_MS + D.GAP_MS - 1); assert.deepEqual(q.log, ['line0'], 'never longer than the cap');
  q.advance(1); assert.deepEqual(q.log, ['line0', 'line1']);
});

test('onUnavailable (no recording, no speech) is handled like no voice, and only once per line', () => {
  const r = rig(); r.d.start([{ ids: ['a'] }, { ids: ['b'] }], r.hooks);
  r.played[0].o.onUnavailable('no-voice'); r.played[0].o.onUnavailable('no-voice'); r.played[0].o.onDone('x');
  r.advance(D.MAX_MS + D.GAP_MS);
  assert.deepEqual(r.log, ['line0', 'line1'], 'one advance, not three');
});

test('skip goes to the next line now; on the last line it ends; the voice of the skipped line is stopped', () => {
  const r = rig(); r.d.start([{ ids: ['a'] }, { ids: ['b'] }], r.hooks);
  const stopsBefore = r.stops.length;
  r.d.skip();
  assert.deepEqual(r.log, ['line0', 'line1']);
  assert.ok(r.stops.length > stopsBefore);
  r.played[0].o.onDone('audio'); r.advance(5000);
  assert.deepEqual(r.log, ['line0', 'line1'], 'the skipped line finishing late does nothing');
  r.d.skip();
  assert.deepEqual(r.log, ['line0', 'line1', 'end']);
  r.d.skip(); assert.deepEqual(r.log, ['line0', 'line1', 'end'], 'nothing after the end');
});

test('replay says the current line again without moving, and the old call can no longer advance', () => {
  const r = rig(); r.d.start([{ ids: ['a'] }, { ids: ['b'] }], r.hooks);
  r.d.replay();
  assert.deepEqual(r.played.map((p) => p.ids), [['a'], ['a']]);
  assert.deepEqual(r.log, ['line0']);
  r.played[0].o.onDone('audio'); r.advance(5000); assert.deepEqual(r.log, ['line0'], 'the first call was replaced');
  r.played[1].o.onDone('audio'); r.advance(D.GAP_MS); assert.deepEqual(r.log, ['line0', 'line1']);
});

test('stop cancels everything: no late line, no end', () => {
  const r = rig(); r.d.start([{ ids: ['a'] }, { ids: ['b'] }], r.hooks);
  r.played[0].o.onDone('audio'); r.d.stop(); r.advance(10000);
  assert.deepEqual(r.log, ['line0']);
  assert.equal(r.d.state().running, false);
  r.d.replay(); r.d.skip(); assert.equal(r.played.length, 1);
});

test('a new start replaces the old sequence', () => {
  const r = rig(); r.d.start([{ ids: ['a'] }, { ids: ['b'] }], r.hooks);
  const old = r.played[0];
  r.d.start([{ ids: ['b'] }], r.hooks);
  old.o.onDone('audio'); r.advance(5000);
  assert.deepEqual(r.log, ['line0', 'line0'], 'only the new first line');
});

test('an empty list (or lines without ids) ends at once', () => {
  const r = rig(); r.d.start([], r.hooks); assert.deepEqual(r.log, ['end']);
  const s = rig(); s.d.start([{ ids: [] }, null], s.hooks); assert.deepEqual(s.log, ['end']);
  assert.equal(s.played.length, 0);
});

test('while the page is hidden the next line waits (and comes when it is shown again)', () => {
  let hide = true; const r = rig({ hidden: () => hide }); r.d.start([{ ids: ['a'] }, { ids: ['b'] }], r.hooks);
  r.played[0].o.onDone('audio'); r.advance(5000);
  assert.deepEqual(r.log, ['line0']);
  hide = false; r.advance(600);
  assert.deepEqual(r.log, ['line0', 'line1']);
});

test('a hook that stops the dialogue stops it: no voice for that line', () => {
  const r = rig(); const h = { onLine: (i) => { r.log.push('line' + i); r.d.stop(); }, onEnd: () => r.log.push('end') };
  r.d.start([{ ids: ['a'] }], h);
  assert.deepEqual(r.log, ['line0']); assert.equal(r.played.length, 0);
});

test('onEnd that starts another dialogue is allowed', () => {
  const r = rig(); const h = { onLine: (i) => r.log.push('A' + i), onEnd: () => { r.d.start([{ ids: ['b'] }], { onLine: () => r.log.push('B0'), onEnd: () => r.log.push('Bend') }); } };
  r.d.start([{ ids: ['a'] }], h);
  r.played[0].o.onDone('audio'); r.advance(D.GAP_MS);
  assert.deepEqual(r.log, ['A0', 'B0']);
});

test('prev goes back one line (the first line: itself again); the voice of the line left is stopped', () => {
  const r = rig(); r.d.start([{ ids: ['a'] }, { ids: ['b'] }, { ids: ['a'] }], r.hooks);
  r.d.skip(); r.d.skip();
  assert.deepEqual(r.log, ['line0', 'line1', 'line2']);
  assert.equal(r.d.prev(), true);
  assert.deepEqual(r.log, ['line0', 'line1', 'line2', 'line1']);
  r.d.prev(); r.d.prev();
  assert.deepEqual(r.log.slice(-2), ['line0', 'line0'], 'on the first line it says that line again');
  r.played[0].o.onDone('audio'); r.advance(5000);
  assert.equal(r.log.filter((x) => x === 'end').length, 0, 'an old call cannot move the dialogue');
});

test('restart goes back to the first line from any line', () => {
  const r = rig(); r.d.start([{ ids: ['a'] }, { ids: ['b'] }], r.hooks);
  r.d.skip(); assert.equal(r.log.slice(-1)[0], 'line1');
  r.d.restart(); assert.equal(r.log.slice(-1)[0], 'line0');
  assert.deepEqual(r.played.slice(-1)[0].ids, ['a']);
});

test('after the end prev and restart run the lines again, the end is not announced a second time (onReplayEnd instead)', () => {
  const r = rig(); const re = [];
  r.hooks.onReplayEnd = () => re.push('re');
  r.d.start([{ ids: ['a'] }, { ids: ['b'] }], r.hooks);
  r.d.skip(); r.d.skip();
  assert.deepEqual(r.log, ['line0', 'line1', 'end']);
  r.d.prev();
  assert.equal(r.log.slice(-1)[0], 'line0', 'the line before the one that was last shown');
  r.d.skip(); r.d.skip(); assert.deepEqual(r.log.filter((x) => x === 'end').length, 1, 'end fired once');
  assert.deepEqual(re, ['re']);
  r.d.restart(); assert.equal(r.log.slice(-1)[0], 'line0');
  r.d.skip(); r.d.skip(); assert.equal(r.log.filter((x) => x === 'end').length, 1); assert.equal(re.length, 2);
});

test('a single line: prev says it again; after stop (or a new screen) prev and restart do nothing', () => {
  const r = rig(); r.d.start([{ ids: ['a'] }], r.hooks);
  r.d.prev(); assert.equal(r.played.length, 2);
  r.d.stop();
  assert.equal(r.d.prev(), false); assert.equal(r.d.restart(), false); assert.equal(r.played.length, 2);
  assert.equal(r.d.state().running, false);
});

test('a start after an earlier end announces its own end again (once per start)', () => {
  const r = rig(); r.d.start([{ ids: ['a'] }], r.hooks); r.d.skip();
  r.d.start([{ ids: ['b'] }], r.hooks); r.d.skip();
  assert.equal(r.log.filter((x) => x === 'end').length, 2);
});
