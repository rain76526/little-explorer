'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../../src/ui/finale-core.js');
require('../../src/content/voice-lines.js');
const CH = require('../../src/content/story-finale.js').chapter;

function world(opts) {
  opts = opts || {};
  let now = 0, seq = 0; const q = [], said = [], events = []; let pending = null;
  const env = {
    play(ids, cb) { said.push(ids.join('+')); if (opts.silent) return { via: 'none' }; pending = cb; return { via: 'voice' }; },
    stop() { pending = null; },
    textOf: (id) => id, now: () => now, hidden: () => false,
    setTimeout(fn, ms) { const t = { id: ++seq, at: now + ms, fn }; q.push(t); return t.id; },
    clearTimeout(id) { const i = q.findIndex((t) => t.id === id); if (i !== -1) q.splice(i, 1); }
  };
  const run = (ms) => { const end = now + ms; for (;;) { q.sort((a, b) => a.at - b.at || a.id - b.id); const t = q[0]; if (!t || t.at > end) break; q.shift(); now = t.at; t.fn(); } now = end; };
  const endVoice = () => { const p = pending; pending = null; if (p) p.onDone(); };
  return { env, run, said, events, endVoice };
}
const hooks = (w) => Object.fromEntries(C.NAMES.map((n) => [n, () => w.events.push(n)]));

test('the plan: five beats, the six sentences split 2 / none / 1 / 1 / 2 in the order of the script; the flight has no words and lasts about 3.5 s', () => {
  const p = C.plan(CH);
  assert.deepEqual(p.map((b) => b.id), ['return', 'fly', 'light', 'badge', 'friends']);
  assert.deepEqual(p.map((b) => b.lines.length), [2, 0, 1, 1, 2]);
  assert.deepEqual([].concat(...p.map((b) => b.lines.map((l) => l.ids[0]))), [1, 2, 3, 4, 5, 6].map((n) => 'final.end.0' + n));
  assert.deepEqual([].concat(...p.map((b) => b.lines.map((l) => l.speaker))), ['mist', 'butter', 'mayor', 'mayor', 'mist', 'mayor']);
  assert.equal(p[1].holdMs, C.FLY_MS); assert.ok(C.FLY_MS >= 3000 && C.FLY_MS <= 4000);
});

test('every beat waits for its voice; the beats come in order; only the whole ending is completed', async () => {
  const w = world(), r = C.run(CH, w.env, hooks(w));
  w.run(0); assert.deepEqual(w.events, ['return']);
  w.run(5000); assert.deepEqual(w.said, ['final.end.01'], 'the voice has not ended: nothing moves');
  w.endVoice(); w.run(800); assert.equal(w.said.length, 2); w.endVoice(); w.run(800);
  assert.equal(w.events.includes('fly'), true); assert.equal(w.events.includes('light'), false);
  w.run(C.FLY_MS + 300); assert.equal(w.events.includes('light'), true);
  for (let i = 0; i < 6; i++) { w.endVoice(); w.run(900); }
  assert.deepEqual(w.events, ['return', 'fly', 'light', 'badge', 'friends']);
  assert.deepEqual(w.said, [1, 2, 3, 4, 5, 6].map((n) => 'final.end.0' + n));
  assert.deepEqual(await r.done, { completed: true, reason: 'end' });
});

test('closed half way: not completed (so nothing is written and the ending plays again from the first beat)', async () => {
  const w = world(), r = C.run(CH, w.env, hooks(w));
  w.run(0); w.endVoice(); w.run(900); w.endVoice(); w.run(900);
  r.stop();
  const res = await r.done;
  assert.equal(res.completed, false);
});

test('skipFly shortens the flight only', async () => {
  const w = world({ silent: true }), r = C.run(CH, w.env, hooks(w));
  r.skipFly(); assert.equal(r.state().index, 0);
  for (let i = 0; i < 400 && r.state().index < 1; i++) w.run(100);
  assert.equal(r.state().index, 1);
  r.skipFly(); w.run(0);
  assert.equal(r.state().index, 2);
  w.run(30000);
  assert.deepEqual(await r.done, { completed: true, reason: 'end' });
});
