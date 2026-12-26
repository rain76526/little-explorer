'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { create } = require('../../src/ui/coach.js');

// a clock and timers the test moves by hand
function world(over) {
  const w = { t: 0, list: [], id: 0, said: [], busy: false, hidden: false };
  const env = Object.assign({
    setTimeout: (fn, ms) => { w.id += 1; w.list.push({ id: w.id, at: w.t + ms, fn }); return w.id; },
    clearTimeout: (id) => { w.list = w.list.filter((x) => x.id !== id); },
    speak: (ids) => w.said.push([w.t, ids.join('+')]),
    busy: () => w.busy,
    hidden: () => w.hidden
  }, over || {});
  w.advance = (ms) => {
    const end = w.t + ms;
    for (;;) {
      const next = w.list.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      w.list = w.list.filter((x) => x !== next); w.t = next.at; next.fn();
    }
    w.t = end;
  };
  w.coach = create(env);
  return w;
}

test('nothing is said before 8 s of quiet; then once; again after 8 s more; then never again (at most 2)', () => {
  const w = world();
  w.coach.arm(() => ['a']);
  w.advance(7999); assert.deepEqual(w.said, []);
  w.advance(1); assert.deepEqual(w.said, [[8000, 'a']]);
  w.advance(8000); assert.deepEqual(w.said, [[8000, 'a'], [16000, 'a']]);
  w.advance(60000); assert.equal(w.said.length, 2);
});
test('any touch starts the quiet time and the count again', () => {
  const w = world();
  w.coach.arm(() => ['a']);
  w.advance(8000); w.advance(8000); assert.equal(w.said.length, 2);
  w.advance(5000); w.coach.touch();
  w.advance(7999); assert.equal(w.said.length, 2);
  w.advance(1); assert.equal(w.said.length, 3);
  w.advance(8000); assert.equal(w.said.length, 4);
  w.advance(30000); assert.equal(w.said.length, 4);
  // a touch before the first time pushes it back
  const v = world(); v.coach.arm(() => ['b']); v.advance(5000); v.coach.touch(); v.advance(7999); assert.equal(v.said.length, 0); v.advance(1); assert.equal(v.said.length, 1);
});
test('while something is still being said, or the page is hidden, it waits and does not count', () => {
  const w = world();
  w.coach.arm(() => ['a']);
  w.busy = true; w.advance(8000); w.advance(8000); assert.deepEqual(w.said, []);
  w.busy = false; w.advance(8000); assert.equal(w.said.length, 1);
  w.hidden = true; w.advance(8000); w.advance(8000); assert.equal(w.said.length, 1);
  w.hidden = false; w.advance(8000); assert.equal(w.said.length, 2);
});
test('a new screen (arm) cancels the old wait and starts a new count; stop() cancels everything', () => {
  const w = world();
  w.coach.arm(() => ['old']); w.advance(6000);
  w.coach.arm(() => ['new']); w.advance(7999); assert.deepEqual(w.said, []);
  w.advance(1); assert.deepEqual(w.said, [[14000, 'new']]);
  w.coach.stop(); w.advance(60000); assert.equal(w.said.length, 1);
  w.coach.touch(); w.advance(60000); assert.equal(w.said.length, 1, 'a stopped coach is not woken by a touch');
});
test('use() changes what is said without changing the clock; the ids are asked for at the moment of speaking; an empty answer says nothing and stops', () => {
  const w = world();
  let phase = 'one';
  w.coach.arm(() => [phase]);
  w.advance(4000); w.coach.use(() => ['two']);
  w.advance(4000); assert.deepEqual(w.said, [[8000, 'two']]);
  const v = world(); v.coach.arm(() => []); v.advance(8000); assert.deepEqual(v.said, []); v.advance(40000); assert.deepEqual(v.said, []);
});
test('the quiet time and the count can be changed (tests, settings)', () => {
  const w = world({ idleMs: 300, maxRepeats: 1 });
  w.coach.arm(() => ['a']); w.advance(300); w.advance(300); w.advance(300);
  assert.equal(w.said.length, 1);
  w.coach.setIdleMs(100); w.coach.touch(); w.advance(100); assert.equal(w.said.length, 2);
});
test('rest(): when speech ends the quiet time starts from that moment, without giving the count back; after the last reminder it does nothing', () => {
  const w = world();
  w.coach.arm(() => ['a']);
  w.advance(6000);            // a long sentence was being said until now
  w.coach.rest();
  w.advance(7999); assert.deepEqual(w.said, []);
  w.advance(1); assert.equal(w.said.length, 1);
  w.coach.rest(); w.advance(7999); assert.equal(w.said.length, 1); w.advance(1); assert.equal(w.said.length, 2);
  w.coach.rest(); w.advance(60000); assert.equal(w.said.length, 2, 'two reminders is the limit, the end of the second one does not start another wait');
  const v = world(); v.coach.rest(); v.advance(60000); assert.deepEqual(v.said, [], 'rest() on a screen that is not armed does nothing');
});

test('a calm screen (a choosing screen) never reminds: not after 8 s, not after a touch, not after speech ends; the next screen does', () => {
  const w = world();
  w.coach.arm(() => ['a'], { calm: true });
  w.advance(60000);
  assert.deepEqual(w.said, []);
  w.coach.touch(); w.coach.rest(); w.advance(60000);
  assert.deepEqual(w.said, []);
  assert.equal(w.coach.state().calm, true);
  w.coach.arm(() => ['b']);
  assert.equal(w.coach.state().calm, false);
  w.advance(8000);
  assert.deepEqual(w.said.map((x) => x[1]), ['b']);
});
test('calm() makes the screen that is armed already calm: the timer that was running does not fire', () => {
  const w = world();
  w.coach.arm(() => ['a']);
  w.advance(5000);
  w.coach.calm();
  w.advance(60000);
  assert.deepEqual(w.said, []);
});
