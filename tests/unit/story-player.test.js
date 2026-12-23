'use strict';
// The story player's core: sentences wait for their voice, voices that fail or never end do not stall it, holdMs is a minimum stay,
// the controls, and nothing late ever fires. A fake clock and a fake voice drive it.
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../../src/ui/story-player.js');

function rig(voice) {   // voice: ms (said in that time) | 'never' | 'none' | 'unavailable' | fn(ids) -> one of those
  const timers = []; let t = 0, seq = 0; const log = [], plays = [];
  const env = {
    now: () => t,
    setTimeout: (fn, ms) => { const id = ++seq; timers.push({ id, at: t + ms, fn }); return id; },
    clearTimeout: (id) => { const i = timers.findIndex((x) => x.id === id); if (i >= 0) timers.splice(i, 1); },
    textOf: (id) => 'x'.repeat(10),
    hidden: () => false,
    stop: () => { log.push('stop'); cur = null; },
    play: (ids, o) => {
      const v = typeof voice === 'function' ? voice(ids) : voice;
      plays.push({ ids, at: t });
      if (v === 'none') return { via: 'none' };
      if (v === 'never') { cur = o; return { via: 'audio' }; }
      if (v === 'unavailable') { env.setTimeout(() => o.onUnavailable(), 0); return { via: 'speech' }; }
      const mine = {}; cur = mine;
      env.setTimeout(() => { if (cur === mine) { cur = null; o.onDone(); } }, v);
      return { via: 'audio' };
    }
  };
  let cur = null;
  const adv = (ms) => {
    const until = t + ms;
    for (;;) {
      timers.sort((a, b) => a.at - b.at || a.id - b.id);
      if (!timers.length || timers[0].at > until) break;
      const x = timers.shift(); t = Math.max(t, x.at); x.fn();
    }
    t = until;
  };
  return { env, adv, log, plays, now: () => t, pending: () => timers.length };
}
const act = (n, lines, holdMs) => ({ id: 'a' + n, lines: lines.map((l, i) => ({ id: 'a' + n + '.' + (i + 1), text: l })), holdMs });
function run(r, beats, opts) {
  const c = P.createCore(r.env), ev = [];
  c.start(beats, opts, { onAct: (i) => ev.push(['act', i, r.now()]), onLine: (i, li) => ev.push(['line', i, li, r.now()]), onEnd: (res) => ev.push(['end', res.reason, res.index, r.now()]), onFinished: (i) => ev.push(['finished', i]) });
  return { c, ev };
}
const ends = (ev) => ev.filter((e) => e[0] === 'end');

test('each sentence is said only when the one before has been said; the next scene follows by itself', () => {
  const r = rig(1000), { c, ev } = run(r, [act(1, ['a', 'b']), act(2, ['c'])]);
  assert.deepEqual(r.plays.map((p) => p.ids[0]), ['a1.1']);
  r.adv(999); assert.equal(r.plays.length, 1, 'the voice is still going');
  r.adv(1); r.adv(350); assert.deepEqual(r.plays.map((p) => p.ids[0]), ['a1.1', 'a1.2']);
  r.adv(1000 + 350 + 1); assert.deepEqual(r.plays.map((p) => p.ids[0]), ['a1.1', 'a1.2', 'a2.1']);
  assert.deepEqual(ev.filter((e) => e[0] === 'act').map((e) => e[1]), [0, 1]);
  r.adv(5000); assert.deepEqual(ends(ev).map((e) => e.slice(1, 3)), [['end', 1]]);
});

test('a voice that fails (unavailable / none) falls back to the time its words need; the story still ends', () => {
  for (const v of ['unavailable', 'none']) {
    const r = rig(v), { ev } = run(r, [act(1, ['a']), act(2, ['b'])]);
    r.adv(20000); assert.equal(ends(ev).length, 1, v); assert.equal(ends(ev)[0][1], 'end');
  }
});

test('a voice that never ends is cut (estimate + 4 s); the story still ends', () => {
  const r = rig('never'), { ev } = run(r, [act(1, ['a']), act(2, ['b'])]);
  r.adv(2099); assert.equal(r.plays.length, 1);
  r.adv(10000); assert.equal(r.plays.length >= 2, true, 'moved on to scene 2');
  r.adv(20000); assert.equal(ends(ev).length, 1);
  assert.ok(r.log.includes('stop'), 'the stuck voice was stopped');
});

test('holdMs is the least a scene stays, counted from its start: a short voice waits, a long voice is not cut', () => {
  let r = rig(500), { ev } = run(r, [act(1, ['a'], 7000), act(2, ['b'], 0)]);
  r.adv(6999); assert.equal(ev.filter((e) => e[0] === 'act').length, 1, 'still on scene 1 at 6.999 s');
  r.adv(2); assert.equal(ev.filter((e) => e[0] === 'act').length, 2, 'scene 2 at 7 s');
  r = rig(6000); ({ ev } = run(r, [act(1, ['a'], 3000), act(2, ['b'], 0)]));
  r.adv(5000); assert.equal(ev.filter((e) => e[0] === 'act').length, 1, 'the voice is longer than holdMs: not cut at 3 s');
  r.adv(1700); assert.equal(ev.filter((e) => e[0] === 'act').length, 2);
});

test('holdAfterVoice: holdMs counts from the end of the voice', () => {
  const r = rig(1000), { ev } = run(r, [act(1, ['a'], 5000), act(2, ['b'], 0)], { holdAfterVoice: true });
  r.adv(1000 + 350 + 4999); assert.equal(ev.filter((e) => e[0] === 'act').length, 1);
  r.adv(2); assert.equal(ev.filter((e) => e[0] === 'act').length, 2);
});

test('next: the following scene at once (the voice is stopped); on the last scene it ends; prev: the scene before (the first: itself)', () => {
  const r = rig(5000), { c, ev } = run(r, [act(1, ['a']), act(2, ['b']), act(3, ['c'])]);
  c.next(); assert.equal(c.state().index, 1); assert.ok(r.log.includes('stop'));
  c.next(); assert.equal(c.state().index, 2);
  c.prev(); assert.equal(c.state().index, 1);
  c.prev(); c.prev(); assert.equal(c.state().index, 0);
  c.next(); c.next(); c.next();
  assert.deepEqual(ends(ev).map((e) => e[1]), ['end']);
  assert.equal(c.state().running, false);
});

test('replay says the scene again from its first sentence', () => {
  const r = rig(1000), { c } = run(r, [act(1, ['a', 'b'])]);
  r.adv(1500); assert.deepEqual(r.plays.map((p) => p.ids[0]), ['a1.1', 'a1.2']);
  c.replay(); assert.equal(r.plays[r.plays.length - 1].ids[0], 'a1.1'); assert.equal(c.state().index, 0);
});

test('skip ends at once with reason skip; stop with abort; the story ends only once whatever is called after', () => {
  let r = rig(5000), x = run(r, [act(1, ['a']), act(2, ['b'])]);
  x.c.skip(); x.c.skip(); x.c.next(); x.c.stop(); r.adv(60000);
  assert.deepEqual(ends(x.ev).map((e) => e[1]), ['skip']);
  r = rig(5000); x = run(r, [act(1, ['a'])]); x.c.stop(); x.c.stop(); r.adv(60000);
  assert.deepEqual(ends(x.ev).map((e) => e[1]), ['abort']);
});

test('nothing late: after skip/stop/end no scene, line or end callback fires from an old timer or voice', () => {
  const r = rig(800), { c, ev } = run(r, [act(1, ['a', 'b']), act(2, ['c'], 9000)]);
  r.adv(300); const n = ev.length; c.skip(); const m = ev.length;
  r.adv(60000); assert.equal(ev.length, m); assert.equal(m, n + 1); assert.equal(r.pending(), 0, 'no timer is left behind');
});

test('leaving a scene (next) leaves no timer of the old scene: it never ends the new one early', () => {
  const r = rig(500), { c, ev } = run(r, [act(1, ['a'], 3000), act(2, ['b'], 9000), act(3, ['c'], 0)]);
  r.adv(600); c.next();   // scene 2 starts at ~600 ms; scene 1's hold timer (3000) must be gone
  r.adv(5000); assert.equal(c.state().index, 1, 'still on scene 2 well before its 9 s');
  assert.equal(ev.filter((e) => e[0] === 'act').length, 2);
});

test('waitAtEnd: after the last scene it waits (back and again stay possible) until next; without it the story ends by itself', () => {
  const r = rig(500), { c, ev } = run(r, [act(1, ['a']), act(2, ['b'])], { waitAtEnd: true });
  r.adv(30000);
  assert.equal(ends(ev).length, 0); assert.equal(c.state().finished, true); assert.ok(ev.some((e) => e[0] === 'finished'));
  c.prev(); assert.equal(c.state().index, 0); assert.equal(c.state().finished, false);
  r.adv(30000); assert.equal(c.state().finished, true); assert.equal(ends(ev).length, 0);
  c.next(); assert.equal(c.state().index, 1); r.adv(30000); c.next();
  assert.deepEqual(ends(ev).map((e) => e[1]), ['end']);
});

test('empty list ends at once; startAt begins at that scene; play while running ends the old one with abort', () => {
  let r = rig(500), x = run(r, []); assert.deepEqual(ends(x.ev).map((e) => e[1]), ['end']);
  r = rig(500); x = run(r, [act(1, ['a']), act(2, ['b']), act(3, ['c'])], { startAt: 2 });
  assert.equal(x.c.state().index, 2);
  const ev2 = []; x.c.start([act(9, ['z'])], {}, { onEnd: (res) => ev2.push(res.reason), onAct: () => {} });
  assert.deepEqual(ends(x.ev).map((e) => e[1]), ['abort']);
  r.adv(60000); assert.deepEqual(ev2, ['end']);
});

test('while the page is hidden the sentences wait (the child is not looking)', () => {
  const r = rig(300); let hid = true; r.env.hidden = () => hid;
  const { ev } = run(r, [act(1, ['a', 'b'])]);
  r.adv(5000); assert.equal(r.plays.length, 1, 'the second sentence waits while hidden');
  hid = false; r.adv(2000); assert.equal(r.plays.length, 2);
});
