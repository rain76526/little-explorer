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

// ---- walking along a list of points (the roads) ----
const P3 = [{ x: 60, y: 80 }, { x: 60, y: 40 }, { x: 80, y: 40 }];
test('pathDuration: speed of one glide, but 500..3000 ms for the whole walk', () => {
  assert.equal(HW.pathDuration(0), 500); assert.equal(HW.pathDuration(130), 500);
  assert.equal(HW.pathDuration(520), 2000); assert.equal(HW.pathDuration(99999), 3000);
});
test('walkPath goes through every point in order, one segment after the other, then cheers and calls onArrive once, after the cheer picture', () => {
  const r = rig(); let arrived = 0;
  const w = r.c.walkPath(P3, { cheer: true, onArrive: () => { arrived++; r.log.push('ARRIVE'); } });
  assert.equal(w.mode, 'walk'); assert.equal(w.segments, 3);
  const ps = () => r.log.filter((x) => x.startsWith('P:')).map((x) => x.slice(2).split(',').slice(0, 2).join(','));
  assert.deepEqual(ps(), ['60,80']);
  r.advance(w.ms + 200);
  assert.deepEqual(ps(), ['60,80', '60,40', '80,40']);
  assert.equal(arrived, 1);
  assert.ok(r.log.indexOf('F:cheer') >= 0 && r.log.indexOf('F:cheer') < r.log.indexOf('ARRIVE'), r.log.join(' '));
  r.advance(5000); assert.equal(arrived, 1); assert.equal(r.pending(), 0);
});
test('walkPath: the segments share the total time by length, and she is mirrored to the left only on a left-going segment', () => {
  const r = rig(); r.c.walkPath([{ x: 10, y: 80 }, { x: 10, y: 20 }], { cheer: false });
  const ms = r.log.filter((x) => x.startsWith('P:')).map((x) => +x.split(',')[2]);
  assert.equal(ms.length, 1); // first segment now; the next ones are set when each is done
  r.advance(1000);
  const all = r.log.filter((x) => x.startsWith('P:')).map((x) => +x.split(',')[2]);
  assert.equal(all.length, 2);
  assert.ok(all[0] > 0 && all[1] > 0 && Math.abs(all[0] / all[1] - 160 / 180) < 0.05); // 160 px left, then 180 px down (the rig map is 400x300)
  assert.equal(r.log.filter((x) => x.startsWith('flip:')).join(), 'flip:true');
});
test('walkPath with motion off: put there at once (120 ms), still cheers and calls onArrive', () => {
  const r = rig({ motion: false }); let n = 0;
  const w = r.c.walkPath(P3, { cheer: true, onArrive: () => n++ });
  assert.equal(w.mode, 'still'); assert.equal(r.pos.x, 80); assert.equal(r.pos.y, 40);
  r.advance(500); assert.equal(n, 1); assert.ok(frames(r.log).includes('cheer'));
  assert.ok(!frames(r.log).some((f) => /^walk-/.test(f)));
});
test('walkPath cut short by another walk: the old onArrive is never called', () => {
  const r = rig(); let a = 0, b = 0;
  r.c.walkPath(P3, { cheer: true, onArrive: () => a++ }); r.advance(300);
  r.c.walkTo(10, 10); r.advance(5000);
  r.c.walkPath(P3, { cheer: true, onArrive: () => b++ }); r.advance(5000);
  assert.equal(a, 0); assert.equal(b, 1);
});
test('finish(): jumps to the last point, cheers, calls onArrive exactly once; nothing left running; false when no path walk is going', () => {
  const r = rig(); let n = 0;
  assert.equal(r.c.finish(), false);
  r.c.walkPath(P3, { cheer: true, onArrive: () => n++ }); r.advance(300);
  assert.equal(r.c.finish(), true);
  assert.equal(n, 1); assert.equal(r.pos.x, 80); assert.ok(frames(r.log).includes('cheer'));
  r.advance(5000); assert.equal(n, 1); assert.equal(r.pending(), 0);
  assert.equal(r.c.finish(), false);
});
test('walkPath with no usable points calls onArrive straight away; with all frames given up she glides in 250 ms and still arrives', () => {
  const r = rig(); let n = 0;
  assert.equal(r.c.walkPath([], { onArrive: () => n++ }).mode, 'none'); assert.equal(n, 1);
  r.c.giveUp(); r.c.walkPath(P3, { onArrive: () => n++ }); r.advance(400); assert.equal(n, 2); assert.equal(r.pos.x, 80);
});
test('walkPath: points on top of where she already stands are skipped (no zero-length segment)', () => {
  const r = rig(); const w = r.c.walkPath([{ x: 50, y: 80 }, { x: 50, y: 80 }, { x: 70, y: 80 }], {});
  assert.equal(w.segments, 1);
});
test('halt(): stops a path walk where she is, no arrival, no cheer, nothing left running', () => {
  const r = rig(); let n = 0;
  r.c.walkPath(P3, { cheer: true, onArrive: () => n++ }); r.advance(300);
  r.c.halt(); r.advance(5000);
  assert.equal(n, 0); assert.equal(r.pending(), 0); assert.ok(!frames(r.log).includes('cheer'));
  assert.equal(frames(r.log).pop(), 'stand');
});
