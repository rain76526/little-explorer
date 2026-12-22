'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const HW = require('../../src/ui/hero-walk.js');

// a fake clock: timers fire when time is advanced
function rig(opts) {
  opts = opts || {};
  let now = 0, id = 0; const timers = new Map();
  const log = [], pos = { x: 50, y: 80 };
  const T = {
    setTimeout: (f, ms) => { timers.set(++id, { at: now + ms, f, every: 0 }); return id; },
    clearTimeout: (i) => timers.delete(i),
    setInterval: (f, ms) => { timers.set(++id, { at: now + ms, f, every: ms }); return id; },
    clearInterval: (i) => timers.delete(i),
  };
  const advance = (ms) => {
    const to = now + ms;
    for (;;) {
      let nextId = null, next = null;
      timers.forEach((t, k) => { if (t.at <= to && (next === null || t.at < next.at)) { next = t; nextId = k; } });
      if (!next) break;
      now = next.at;
      if (next.every) next.at += next.every; else timers.delete(nextId);
      next.f();
    }
    now = to;
  };
  const c = HW.create({
    curPos: () => ({ x: pos.x, y: pos.y }),
    size: () => ({ w: 400, h: 300 }),
    motionOn: () => opts.motion !== false,
    setFrame: (n) => log.push('F:' + n),
    setFlip: (f) => log.push('flip:' + f),
    setPos: (x, y, ms) => { pos.x = x; pos.y = y; log.push('P:' + x + ',' + y + ',' + ms); },
    timers: T,
  });
  return { c, log, advance, pos, pending: () => timers.size };
}
const frames = (log) => log.filter((x) => x.startsWith('F:')).map((x) => x.slice(2));

test('duration follows the distance and stays within 350..900 ms', () => {
  assert.equal(HW.duration(0), 350);
  assert.equal(HW.duration(30), 350);
  assert.equal(HW.duration(130), 500);
  assert.equal(HW.duration(5000), 900);
  assert.ok(HW.duration(200) > HW.duration(100));
});

test('walking cycles walk-1..4 every 120 ms, glides, and stands again; no cheer on bare ground', () => {
  const r = rig();
  const res = r.c.walkTo(80, 80);
  assert.equal(res.mode, 'walk');
  assert.equal(res.ms, HW.duration(120));
  r.advance(res.ms + 200);
  const f = frames(r.log);
  assert.deepEqual(f.slice(0, 5), ['walk-1', 'walk-2', 'walk-3', 'walk-4', 'walk-1']);
  assert.equal(f[f.length - 1], 'stand');
  assert.ok(!f.includes('cheer'));
  assert.equal(r.pending(), 0, 'no timer is left running');
});

test('arrival at a place cheers for 600 ms, then stands', () => {
  const r = rig();
  const res = r.c.walkTo(80, 40, { cheer: true });
  r.advance(res.ms + 100);
  assert.equal(frames(r.log).slice(-1)[0], 'cheer');
  r.advance(HW.CHEER_MS - 50);
  assert.equal(frames(r.log).slice(-1)[0], 'cheer');
  r.advance(100);
  assert.equal(frames(r.log).slice(-1)[0], 'stand');
  assert.equal(r.pending(), 0);
});

test('walking left mirrors the picture, walking right does not, a straight up/down walk keeps the last side', () => {
  const r = rig();
  r.c.walkTo(20, 80); assert.ok(r.log.includes('flip:true'));
  r.advance(2000); r.log.length = 0;
  r.c.walkTo(20, 20); assert.ok(!r.log.includes('flip:false') && !r.log.includes('flip:true'), 'no sideways move: side kept');
  r.advance(2000); r.log.length = 0;
  r.c.walkTo(70, 20); assert.ok(r.log.includes('flip:false'));
});

test('a new walk takes over from where she is: old timers stopped, no cheer left over from the first', () => {
  const r = rig();
  r.c.walkTo(80, 40, { cheer: true });
  r.advance(200);
  const res = r.c.walkTo(10, 40);                 // bare ground, interrupts the walk to a place
  r.advance(res.ms + 2000);
  assert.ok(!frames(r.log).includes('cheer'), 'the interrupted walk never cheers');
  assert.equal(frames(r.log).slice(-1)[0], 'stand');
  assert.equal(r.pending(), 0);
});

test('a new walk during the cheer ends the cheer at once', () => {
  const r = rig();
  const a = r.c.walkTo(80, 40, { cheer: true }); r.advance(a.ms + 100);
  assert.equal(frames(r.log).slice(-1)[0], 'cheer');
  r.c.walkTo(30, 40); r.advance(60);
  assert.equal(frames(r.log).slice(-1)[0], 'walk-1');
  r.advance(3000);
  assert.equal(frames(r.log).slice(-1)[0], 'stand');
  assert.equal(r.pending(), 0);
});

test('already there: no walking frames, still cheers at a place', () => {
  const r = rig();
  const res = r.c.walkTo(50, 80, { cheer: true });
  assert.equal(res.mode, 'there');
  assert.deepEqual(frames(r.log), ['cheer']);
  r.advance(700);
  assert.equal(frames(r.log).slice(-1)[0], 'stand');
});

test('motion off: no frame cycling and a very short move, but the cheer on arrival stays', () => {
  const r = rig({ motion: false });
  const res = r.c.walkTo(80, 40, { cheer: true });
  assert.equal(res.mode, 'still');
  assert.equal(res.ms, 120);
  r.advance(1000);
  const f = frames(r.log);
  assert.ok(!f.some((x) => x.startsWith('walk')), 'no walking frames: ' + f);
  assert.ok(f.includes('cheer'));
  assert.equal(f.slice(-1)[0], 'stand');
  const r2 = rig({ motion: false }); r2.c.walkTo(80, 40); r2.advance(1000);
  assert.ok(!frames(r2.log).includes('cheer'), 'bare ground does not cheer, even with motion off');
});

test('a frame that cannot load: giveUp() drops the whole set, the old short glide is used, nothing runs on', () => {
  const r = rig();
  r.c.walkTo(80, 40); r.advance(100);
  r.c.giveUp();
  assert.ok(r.c.isBroken());
  assert.equal(r.log.filter((x) => x === 'F:old').length, 1);
  assert.equal(r.pending(), 0, 'the timers of the walk in progress are stopped');
  r.log.length = 0;
  const res = r.c.walkTo(20, 40, { cheer: true });
  assert.equal(res.mode, 'old');
  r.advance(3000);
  assert.deepEqual(frames(r.log), [], 'no frame is ever set again');
  assert.equal(r.pos.x, 20);
});

// ---- sets (outfits): which pictures a set uses, and when it counts as complete ----
const allOf = (set) => Object.fromEntries(HW.setIds(set).map((id) => [id, { file: id + '.webp', w: 1, h: 1 }]));

test('sets: the first set keeps its old picture ids; every other set is hero.<set>.<frame>', () => {
  assert.equal(HW.BASE_SET, 'girl');
  assert.equal(HW.frameId('girl', 'stand'), 'hero.stand');
  assert.equal(HW.frameId('girl', 'walk-3'), 'hero.walk-3');
  assert.equal(HW.frameId('boy', 'stand'), 'hero.boy.stand');
  assert.equal(HW.frameId('princess-a', 'cheer'), 'hero.princess-a.cheer');
  assert.deepEqual(HW.setIds('girl'), ['hero.stand', 'hero.cheer', 'hero.walk-1', 'hero.walk-2', 'hero.walk-3', 'hero.walk-4']);
  assert.equal(HW.setIds('boy').length, 6);
});

test('sets: a set is complete only with all six pictures in the manifest; ids that are not set names never are', () => {
  const files = Object.assign(allOf('girl'), allOf('boy'));
  assert.equal(HW.complete(files, 'girl'), true);
  assert.equal(HW.complete(files, 'boy'), true);
  assert.equal(HW.complete(files, 'prince-a'), false);
  const stand = { 'hero.princess-a.stand': { file: 'x' } };
  assert.equal(HW.complete(Object.assign({}, files, stand), 'princess-a'), false, 'only a stand picture is not a set');
  for (const k of HW.setIds('boy')) {
    const f = Object.assign({}, files); delete f[k];
    assert.equal(HW.complete(f, 'boy'), false, 'missing ' + k);
  }
  for (const bad of ['', 'Boy', '../x', 'a b', '__proto__', 'constructor', undefined, null, 7]) assert.equal(HW.complete(files, bad), false, String(bad));
  assert.equal(HW.complete(null, 'girl'), false);
  assert.equal(HW.complete(undefined, 'girl'), false);
});
