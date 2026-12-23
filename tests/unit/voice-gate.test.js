'use strict';
// The voice gate (src/voice/voice-gate.js): a change of screen waits for the voice to end, never longer than the limit.
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../../src/voice/voice-gate.js');

function rig() {
  let t = 0, k = 0, busy = false; const timers = new Map();
  const gate = G.create({
    busy: () => busy, now: () => t,
    setTimeout: (f, ms) => { timers.set(++k, { at: t + ms, f }); return k; },
    clearTimeout: (h) => timers.delete(h)
  });
  const advance = (ms) => {
    const end = t + ms;
    for (;;) {   // run the timers in order, as a clock would
      const due = [...timers.entries()].filter(([, v]) => v.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      t = Math.max(t, due[1].at); timers.delete(due[0]); due[1].f();
    }
    t = end;
  };
  return { gate, advance, setBusy: (b) => { busy = b; }, timers: () => timers.size, now: () => t };
}

test('nothing is being said: runs at once, no timer left', () => {
  const r = rig(); let n = 0;
  const h = r.gate.whenQuiet(() => { n += 1; });
  assert.equal(n, 1); assert.equal(r.timers(), 0); assert.equal(h.pending(), false);
});

test('being said: waits, runs within one look after it ended, exactly once', () => {
  const r = rig(); let n = 0, at = -1;
  r.setBusy(true);
  const h = r.gate.whenQuiet(() => { n += 1; at = r.now(); });
  r.advance(1500); assert.equal(n, 0); assert.equal(h.pending(), true);
  r.setBusy(false); r.advance(G.POLL_MS);
  assert.equal(n, 1); assert.ok(at >= 1500 && at <= 1500 + G.POLL_MS, 'ran at ' + at);
  r.advance(20000); assert.equal(n, 1); assert.equal(r.timers(), 0);
});

test('a voice that never ends (no "ended" event): runs at the limit, not later', () => {
  const r = rig(); let at = -1;
  r.setBusy(true);
  r.gate.whenQuiet(() => { at = r.now(); });
  r.advance(G.MAX_MS - 1); assert.equal(at, -1);
  r.advance(1); assert.equal(at, G.MAX_MS);
  const r2 = rig(); let at2 = -1; r2.setBusy(true);
  r2.gate.whenQuiet(() => { at2 = r2.now(); }, 2500);
  r2.advance(10000); assert.equal(at2, 2500);
});

test('cancel: never runs; now(): runs at once and only once', () => {
  const r = rig(); let a = 0, b = 0; r.setBusy(true);
  const h1 = r.gate.whenQuiet(() => { a += 1; });
  h1.cancel(); r.setBusy(false); r.advance(20000);
  assert.equal(a, 0); assert.equal(r.timers(), 0); assert.equal(h1.pending(), false);
  r.setBusy(true);
  const h2 = r.gate.whenQuiet(() => { b += 1; });
  h2.now(); assert.equal(b, 1); assert.equal(r.timers(), 0);
  h2.now(); r.setBusy(false); r.advance(20000); assert.equal(b, 1);
});

test('limit 0 does not wait at all; a bad limit falls back to the default', () => {
  const r = rig(); let n = 0; r.setBusy(true);
  r.gate.whenQuiet(() => { n += 1; }, 0); assert.equal(n, 1);
  let at = -1; r.gate.whenQuiet(() => { at = r.now(); }, NaN); const t0 = r.now();
  r.advance(20000); assert.equal(at - t0, G.MAX_MS);
});
