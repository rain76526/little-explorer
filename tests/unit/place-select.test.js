'use strict';
// The one-tap rule of the map places (src/ui/place-select.js): tap -> walk (name said) -> arrive -> open; skip, redirect, cancel,
// no double opening. And the place-name voice lines.
const test = require('node:test');
const assert = require('node:assert/strict');
const PS = require('../../src/ui/place-select.js');
const VL = require('../../src/content/voice-lines.js');
const VP = require('../../src/content/voice-lines-places.js');

// a fake world: a clock, timers, and a hero whose walk ends when the test says so (arrive())
function rig(extra) {
  const log = []; let t = 1000, k = 0; const timers = new Map(); let arrival = null, walking = false;
  const s = PS.create({
    now: () => t,
    speak: (id) => log.push('say ' + id),
    walk: (id, onArrive) => { log.push('walk ' + id); arrival = onArrive; walking = true; },
    stop: () => { log.push('stop'); arrival = null; walking = false; },
    skip: () => { log.push('skip'); if (arrival) { const f = arrival; arrival = null; walking = false; f(); } return true; },
    walkTo: (x, y) => { log.push('ground ' + x + ',' + y); arrival = null; },
    mark: (id, on) => log.push((on ? 'mark ' : 'unmark ') + id),
    later: (f, ms) => { timers.set(++k, { at: t + ms, f }); return k; },
    unlater: (h) => timers.delete(h),
    ...(extra || {})
  });
  const advance = (ms) => { t += ms; [...timers.entries()].filter(([, v]) => v.at <= t).forEach(([h, v]) => { timers.delete(h); v.f(); }); };
  return { s, log, advance, at: (ms) => { t = ms; }, enter: (n) => () => log.push('enter ' + n), arrive: () => { if (arrival) { const f = arrival; arrival = null; walking = false; f(); } }, walking: () => walking, timers: () => timers.size };
}
const count = (log, w) => log.filter((x) => x === w || x.startsWith(w + ' ')).length;

test('one tap: mark, name said, walk; nothing opens until she has arrived and ENTER_MS has passed', () => {
  const r = rig();
  assert.equal(r.s.tap('logic', r.enter('logic'), false), 'go');
  assert.deepEqual(r.log, ['mark logic', 'say logic', 'walk logic']);
  r.advance(5000); assert.equal(count(r.log, 'enter'), 0); // still walking: never opens by itself
  r.arrive();
  assert.equal(r.s.phase(), 'wait'); assert.equal(count(r.log, 'enter'), 0);
  r.advance(PS.ENTER_MS - 1); assert.equal(count(r.log, 'enter'), 0);
  r.advance(1);
  assert.deepEqual(r.log.slice(3), ['unmark logic', 'enter logic']); assert.equal(r.s.selected(), null);
  assert.equal(PS.ENTER_MS, 400);
});
test('a tap on the same place within 250 ms is a double tap: ignored; later it skips the walk, then it opens once', () => {
  const r = rig();
  r.s.tap('story', r.enter('story'), false);
  r.at(1000 + PS.GUARD_MS - 1);
  assert.equal(r.s.tap('story', r.enter('story'), false), 'guard'); assert.equal(count(r.log, 'skip'), 0);
  r.at(1000 + PS.GUARD_MS);
  assert.equal(r.s.tap('story', r.enter('story'), false), 'skip'); assert.equal(count(r.log, 'skip'), 1);
  assert.equal(r.s.phase(), 'wait'); assert.equal(count(r.log, 'enter'), 0);
  assert.equal(r.s.tap('story', r.enter('story'), false), 'guard'); // while it is about to open
  r.advance(PS.ENTER_MS);
  assert.equal(count(r.log, 'enter'), 1);
  r.arrive(); r.advance(5000); assert.equal(count(r.log, 'enter'), 1);
});
test('tapping a place again while it is about to open does not open it twice or restart the walk', () => {
  const r = rig();
  r.s.tap('math', r.enter('math'), false); r.arrive(); r.at(5000);
  for (let i = 0; i < 5; i++) assert.equal(r.s.tap('math', r.enter('math'), false), 'guard');
  r.advance(PS.ENTER_MS); r.advance(2000);
  assert.equal(count(r.log, 'enter'), 1); assert.equal(count(r.log, 'walk'), 1);
});
test('another place while walking: the old trip is dropped (never opens), the new one goes and opens', () => {
  const r = rig();
  r.s.tap('math', r.enter('math'), false); r.at(2000);
  assert.equal(r.s.tap('home', r.enter('home'), false), 'go');
  assert.deepEqual(r.log.slice(3), ['unmark math', 'stop', 'mark home', 'say home', 'walk home']);
  r.arrive(); r.advance(PS.ENTER_MS);
  assert.deepEqual(r.log.filter((x) => x.startsWith('enter')), ['enter home']);
});
test('another place after arriving (waiting to open): the first never opens', () => {
  const r = rig();
  r.s.tap('math', r.enter('math'), false); r.arrive(); r.advance(100);
  r.s.tap('logic', r.enter('logic'), false); r.arrive(); r.advance(5000);
  assert.deepEqual(r.log.filter((x) => x.startsWith('enter')), ['enter logic']); assert.equal(r.timers(), 0);
});
test('bare ground while walking cancels the trip: she stops and walks there, nothing opens, nothing stays picked', () => {
  const r = rig();
  r.s.tap('games', r.enter('games'), false);
  r.s.ground(40, 70);
  assert.deepEqual(r.log.slice(3), ['unmark games', 'stop', 'ground 40,70']); assert.equal(r.s.selected(), null);
  r.arrive(); r.advance(5000); assert.equal(count(r.log, 'enter'), 0);
});
test('bare ground while waiting to open cancels it too', () => {
  const r = rig();
  r.s.tap('games', r.enter('games'), false); r.arrive(); r.advance(100);
  r.s.ground(10, 10); r.advance(5000);
  assert.equal(count(r.log, 'enter'), 0); assert.equal(r.timers(), 0);
});
test('keyboard / screen reader click: she is sent to the door and the place opens at once; a trip in progress is dropped', () => {
  const r = rig(); const jumps = [];
  const s = PS.create({ now: () => 0, speak() {}, walk: (id, f) => r.log.push('walk ' + id), jump: (id) => jumps.push(id), stop() { r.log.push('stop'); }, skip: () => true, walkTo() {}, mark: (id, on) => r.log.push((on ? 'mark ' : 'unmark ') + id), later: () => 1, unlater() {} });
  assert.equal(s.tap('math', () => r.log.push('enter math'), true), 'enter');
  assert.deepEqual(jumps, ['math']); assert.deepEqual(r.log, ['enter math']);
  s.tap('story', () => r.log.push('enter story'), false); // a trip is going
  assert.equal(s.tap('logic', () => r.log.push('enter logic'), true), 'enter');
  assert.deepEqual(r.log.slice(1), ['mark story', 'walk story', 'unmark story', 'stop', 'enter logic']); assert.equal(s.selected(), null);
});
test('she is already there (the walk calls back at once): it still waits ENTER_MS before opening', () => {
  const log = []; let t = 0; const timers = [];
  const s = PS.create({ now: () => t, speak() {}, walk: (id, f) => f(), stop() {}, skip: () => true, walkTo() {}, mark() {}, later: (f, ms) => { timers.push([f, ms]); return timers.length; }, unlater() {} });
  s.tap('home', () => log.push('enter'), false);
  assert.equal(log.length, 0); assert.equal(timers.length, 1); assert.equal(timers[0][1], PS.ENTER_MS);
  timers[0][0](); assert.deepEqual(log, ['enter']);
});
test('clear() during a walk stops her and drops the trip; clear() with nothing picked does nothing; clear after opening does not stop her', () => {
  const r = rig();
  r.s.clear(); assert.deepEqual(r.log, []);
  r.s.tap('logic', r.enter('logic'), false); r.s.clear();
  assert.equal(r.s.selected(), null); assert.deepEqual(r.log.slice(3), ['unmark logic', 'stop']);
  r.arrive(); r.advance(5000); assert.equal(count(r.log, 'enter'), 0);
  r.s.clear(); assert.equal(count(r.log, 'stop'), 1);
  const r2 = rig(); r2.s.tap('math', r2.enter('math'), false); r2.arrive(); r2.advance(PS.ENTER_MS);
  assert.equal(count(r2.log, 'stop'), 0);
});
test('five place-name lines are registered, say just the name, and are all pending recording', () => {
  assert.deepEqual(Object.keys(VP.LINES).sort(), ['place.games', 'place.home', 'place.logic', 'place.math', 'place.story']);
  assert.deepEqual(VP.PENDING.slice().sort(), Object.keys(VP.LINES).sort());
  assert.deepEqual(Object.values(VP.LINES).sort(), ['小遊戲屋', '我的家', '故事屋', '智慧森林', '水果商店'].sort());
  for (const [id, text] of Object.entries(VP.LINES)) { assert.equal(VL.has(id), true, id); assert.equal(VL.textOf(id), text); assert.equal(VL.audioFile(id), null, id); }
  assert.equal(Object.keys(VL.LINES).some((k) => k.indexOf('place.') === 0), false, 'the main list is unchanged');
});

// ---- the place waits for the name still being said (voice gate)
function gated(quietNow) {
  const waits = [];
  const r = rig({
    whenQuiet: (f) => {
      const w = { done: false, cancel() { w.done = true; }, now() { if (!w.done) { w.done = true; f(); } } };
      waits.push(w); if (quietNow) w.now(); return w;
    }
  });
  return Object.assign(r, { waits });
}
test('voice still being said when she arrives: the place waits, then opens once the voice has ended', () => {
  const r = gated(false);
  r.s.tap('math', r.enter('math'), false); r.arrive(); r.advance(PS.ENTER_MS);
  assert.equal(count(r.log, 'enter'), 0); assert.equal(r.s.phase(), 'speech'); assert.equal(r.s.selected(), 'math');
  r.waits[0].now();   // the voice ended (or the limit passed)
  assert.equal(count(r.log, 'enter'), 1); assert.equal(r.s.selected(), null);
});
test('nothing being said: opens as before, no waiting phase left', () => {
  const r = gated(true);
  r.s.tap('math', r.enter('math'), false); r.arrive(); r.advance(PS.ENTER_MS);
  assert.equal(count(r.log, 'enter'), 1); assert.equal(r.s.phase(), null);
});
test('while it waits: a tap right away is a double tap (ignored), a later tap on the same place opens it at once', () => {
  const r = gated(false);
  r.s.tap('math', r.enter('math'), false); r.arrive(); r.advance(PS.ENTER_MS);
  assert.equal(r.s.tap('math', r.enter('math'), false), 'guard'); assert.equal(count(r.log, 'enter'), 0);
  r.advance(PS.GUARD_MS);
  assert.equal(r.s.tap('math', r.enter('math'), false), 'skip'); assert.equal(count(r.log, 'enter'), 1);
});
test('while it waits: another place or bare ground cancels, the late voice end opens nothing', () => {
  const r = gated(false);
  r.s.tap('math', r.enter('math'), false); r.arrive(); r.advance(PS.ENTER_MS);
  const w = r.waits[0];
  r.s.tap('logic', r.enter('logic'), false);
  assert.equal(w.done, true); w.now(); assert.equal(count(r.log, 'enter'), 0);
  r.s.ground(10, 10); assert.equal(r.s.selected(), null);
});
