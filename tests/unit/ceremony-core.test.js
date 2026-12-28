'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../../src/ui/ceremony-core.js');
require('../../src/content/voice-lines.js');
const stories = require('../../src/content/stories.js');
const ch1 = require('../../src/content/story-ch01.js').chapter;

// a fake clock and a voice that ends when the test says so (or never)
function world(opts) {
  opts = opts || {};
  let now = 0, seq = 0; const q = [], said = [], events = []; let pending = null;
  const env = {
    play(ids, cb) { said.push(ids.join('+')); events.push('say:' + ids.join('+')); if (opts.silent) return { via: 'none' }; pending = cb; return { via: 'voice' }; },
    stop() { pending = null; },
    textOf: (id) => id, now: () => now, hidden: () => false,
    setTimeout(fn, ms) { const t = { id: ++seq, at: now + ms, fn }; q.push(t); return t.id; },
    clearTimeout(id) { const i = q.findIndex((t) => t.id === id); if (i !== -1) q.splice(i, 1); }
  };
  const run = (ms) => { const end = now + ms; for (;;) { q.sort((a, b) => a.at - b.at || a.id - b.id); const t = q[0]; if (!t || t.at > end) break; q.shift(); now = t.at; t.fn(); } now = end; };
  const endVoice = () => { const p = pending; pending = null; if (p) p.onDone(); };
  return { env, run, said, events, endVoice, hasVoice: () => !!pending };
}
const NEXT = ['next.a', 'next.b'];   // the mayor's last sentences (where to go now): chosen from the save by the page, handed in
const hooks = (w) => ({ give: () => w.events.push('give'), take: () => w.events.push('take'), set: () => w.events.push('set') });

test('chapter 1: the villager says the thanks and the gem line, the mayor says the gem line and then the sentences about where to go (handed in); the middle beat has no words', () => {
  const p = C.plan(ch1, NEXT);
  assert.deepEqual(p.map((b) => b.id), ['give', 'take', 'set']);
  assert.deepEqual(p[0].lines.map((l) => l.ids[0]), ['npc.rabbit.ch01.reward.01', 'npc.rabbit.ch01.reward.02']);
  assert.deepEqual(p[1].lines, []); assert.equal(p[1].holdMs, C.FLY_MS);
  assert.deepEqual(p[2].lines.map((l) => l.ids[0]), ['npc.rabbit.ch01.reward.03', 'next.a', 'next.b']);
  assert.ok(C.FLY_MS >= 3000 && C.FLY_MS <= 4000);
});

test('the three beats come in order and each waits for its voice; done says completed once', async () => {
  const w = world(), r = C.run(ch1, w.env, hooks(w), { next: NEXT });
  let n = 0; r.done.then(() => { n += 1; });
  w.run(0); assert.deepEqual(w.events, ['give', 'say:npc.rabbit.ch01.reward.01']);
  w.run(3000); assert.deepEqual(w.events, ['give', 'say:npc.rabbit.ch01.reward.01'], 'the voice has not ended: no next line, no next beat');
  w.endVoice(); w.run(1000); assert.equal(w.said.length, 2);
  w.endVoice(); w.run(500);
  assert.equal(w.events.includes('take'), true); assert.equal(w.events.includes('set'), false);
  w.run(C.FLY_MS + 200);
  assert.equal(w.events.filter((e) => e === 'set').length, 1);
  assert.equal(w.events.indexOf('take') < w.events.indexOf('set'), true);
  for (let i = 0; i < 3; i++) { w.endVoice(); w.run(1000); }
  assert.deepEqual(await r.done, { completed: true, reason: 'end' });
  assert.equal(n, 1);
  assert.deepEqual(w.said, ['npc.rabbit.ch01.reward.01', 'npc.rabbit.ch01.reward.02', 'npc.rabbit.ch01.reward.03', 'next.a', 'next.b']);
});

test('skipFly shortens the flight only: the third beat and its voice still come; skipping at another beat does nothing', async () => {
  const w = world({ silent: true }), r = C.run(ch1, w.env, hooks(w), { next: NEXT });
  r.skipFly(); assert.equal(r.state().index, 0);   // beat 1: nothing to skip
  for (let i = 0; i < 400 && r.state().index < 1; i++) w.run(100);
  assert.equal(r.state().index, 1);
  r.skipFly(); w.run(0);
  assert.equal(r.state().index, 2); assert.equal(w.events.includes('set'), true);
  w.run(20000);
  assert.deepEqual(await r.done, { completed: true, reason: 'end' });
  assert.equal(w.said.slice(-3).join(), 'npc.rabbit.ch01.reward.03,next.a,next.b');
});

test('no voice at all (nothing recorded, no speech): the whole show still ends by itself', async () => {
  const w = world({ silent: true }), r = C.run(ch1, w.env, hooks(w), { next: NEXT });
  w.run(60000);
  assert.deepEqual(await r.done, { completed: true, reason: 'end' });
});

test('stopped half way (page closed): not completed, so no flag; nothing late fires; done settles once', async () => {
  const w = world(), r = C.run(ch1, w.env, hooks(w), { next: NEXT });
  w.run(100); w.endVoice(); w.run(2000);
  r.stop(); r.stop();
  const before = w.events.length;
  w.run(60000);
  assert.equal(w.events.length, before);
  assert.deepEqual(await r.done, { completed: false, reason: 'abort' });
});

test('a hook that throws does not stop the show; a chapter with no mayor line still ends', async () => {
  const w = world({ silent: true });
  const r = C.run(ch1, w.env, { give() { throw new Error('x'); }, take() { throw new Error('y'); }, set() { throw new Error('z'); } });
  w.run(60000);
  assert.equal((await r.done).completed, true);
  const only = { transitions: { reward: [{ ids: ['a'], speaker: 'owl' }] } };
  assert.deepEqual(C.plan(only).map((b) => b.lines.length), [1, 0, 0]);
  const w2 = world({ silent: true }); const r2 = C.run(only, w2.env, {}); w2.run(60000);
  assert.equal((await r2.done).completed, true);
});
