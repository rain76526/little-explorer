'use strict';
// story-ui.js, the replay of a level: replay.auto (once as the round begins, only if the child has not touched anything) and replay.afterWrong
// (after the hint of a wrong answer); never two at once, never for another round than the one on the screen; a level without the flags is untouched.
// story-ui.js is a page script: it runs here in a small made-up page.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function page(story) {
  const timers = [];
  const ctx = { location: { search: '' }, document: {}, console, timers, setTimeout: (f, ms) => { timers.push({ f, ms, live: true }); return timers.length; }, clearTimeout: (i) => { if (timers[i - 1]) timers[i - 1].live = false; } };
  ctx.LE = { scene: { active: () => true }, stories: { storyOfLevel: () => story } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../src/ui/story-ui.js'), 'utf8') + '\n;globalThis.__ui = LE.storyUi;', ctx);
  return ctx;
}
const view = (placed) => ({ view: () => ({ slots: [{ id: 's', items: placed ? ['a'] : [], fixed: placed ? [false] : [] }] }) });
const level = (replay) => ({ levelId: 'x.L1', replay });

test('replay.auto: runs the registered action once for a round, with auto: true, when nothing is on the table', () => {
  const c = page({ id: 's1' }), ui = c.__ui, calls = [];
  c.round = view(false);
  ui.registerReplay('k', (x) => { calls.push(x.auto); x.done(); });
  assert.equal(ui.autoReplay(level({ key: 'k', kind: 'look', auto: true }), c.round), true);
  assert.deepEqual(calls, [true]);
  assert.equal(ui.autoReplay(level({ key: 'k', kind: 'look', auto: true }), c.round), false, 'a second call for the same round does nothing');
  assert.equal(calls.length, 1);
});

test('replay.auto: not when the child has already put something, not for another round, not when the flag is missing, not without a story', () => {
  const c = page({ id: 's1' }), ui = c.__ui; let n = 0;
  ui.registerReplay('k', (x) => { n++; x.done(); });
  c.round = view(true);
  assert.equal(ui.autoReplay(level({ key: 'k', auto: true }), c.round), false);
  c.round = view(false); const other = view(false);
  assert.equal(ui.autoReplay(level({ key: 'k', auto: true }), other), false, 'the round on the screen is another one');
  assert.equal(ui.autoReplay(level({ key: 'k', kind: 'look' }), c.round), false, 'no flag');
  assert.equal(ui.autoReplay({ levelId: 'x.L1' }, c.round), false, 'no replay at all');
  const bare = page(null); bare.round = view(false); bare.__ui.registerReplay('k', () => { n++; });
  assert.equal(bare.__ui.autoReplay(level({ key: 'k', auto: true }), bare.round), false, 'no story: the old way, nothing runs');
  assert.equal(n, 0);
});

test('replay.afterWrong: runs after a wrong answer, every time; not when the flag is missing', () => {
  const c = page({ id: 's1' }), ui = c.__ui; let n = 0;
  c.round = view(true);
  ui.registerReplay('k', (x) => { n++; x.done(); });
  assert.equal(ui.afterWrong(level({ key: 'k', afterWrong: true }), c.round), true);
  assert.equal(ui.afterWrong(level({ key: 'k', afterWrong: true }), c.round), true);
  assert.equal(n, 2);
  assert.equal(ui.afterWrong(level({ key: 'k', auto: true }), c.round), false);
  assert.equal(ui.afterWrong(level({ key: 'k', afterWrong: true }), view(true)), false, 'another round');
  assert.equal(n, 2);
});

test('never two replays at once: while one runs the others wait for their turn (they are skipped, not queued); done frees it, once', () => {
  const c = page({ id: 's1' }), ui = c.__ui; let n = 0, release = null;
  c.round = view(false);
  ui.registerReplay('k', (x) => { n++; release = x.done; });
  assert.equal(ui.autoReplay(level({ key: 'k', auto: true, afterWrong: true }), c.round), true);
  assert.equal(ui.afterWrong(level({ key: 'k', auto: true, afterWrong: true }), c.round), false, 'busy');
  const first = release; first();
  assert.equal(ui.afterWrong(level({ key: 'k', afterWrong: true }), c.round), true, 'free again');
  assert.equal(n, 2);
  first();   // the old run says it is done a second time: it must not free the new one
  assert.equal(ui.afterWrong(level({ key: 'k', afterWrong: true }), c.round), false, 'the new run still holds it');
  assert.equal(n, 2);
});

test('a key nobody registered runs nothing and holds nothing', () => {
  const c = page({ id: 's1' }), ui = c.__ui;
  c.round = view(false);
  assert.equal(ui.afterWrong(level({ key: 'none', afterWrong: true }), c.round), false);
  ui.registerReplay('k', (x) => x.done());
  assert.equal(ui.afterWrong(level({ key: 'k', afterWrong: true }), c.round), true);
});

// ---- level.afterWin: the registered action runs after the win lines; the buttons come when it is done (or after 6 s, or when it throws) ----
test('afterWin: no key, or a key nobody registered: done at once', () => {
  const c = page({ id: 's1' }), ui = c.__ui; let n = 0;
  assert.equal(ui.runAfterWin({ levelId: 'x' }, {}, () => n++), false);
  assert.equal(ui.runAfterWin({ levelId: 'x', afterWin: 'nobody' }, {}, () => n++), false);
  assert.equal(n, 2);
});

test('afterWin: the action gets the container and a done; done once only, the 6 s timer is let go', () => {
  const c = page({ id: 's1' }), ui = c.__ui; let n = 0, got = null, fin = null;
  ui.registerAfterWin('k', (box, done) => { got = box; fin = done; });
  assert.equal(ui.runAfterWin({ levelId: 'x', afterWin: 'k' }, 'BOX', () => n++), true);
  assert.equal(got, 'BOX'); assert.equal(n, 0, 'the buttons wait for the action');
  fin(); fin();
  assert.equal(n, 1);
  assert.equal(c.timers[0].live, false, 'the timer of 6 s is cleared');
  assert.equal(c.timers[0].ms, 6000);
});

test('afterWin: an action that throws, or never ends, lets the buttons come; also accepts { key }', () => {
  const c = page({ id: 's1' }), ui = c.__ui; let n = 0;
  ui.registerAfterWin('bad', () => { throw new Error('x'); });
  ui.runAfterWin({ levelId: 'x', afterWin: 'bad' }, {}, () => n++);
  assert.equal(n, 1, 'thrown: the buttons come');
  ui.registerAfterWin('hang', () => {});
  ui.runAfterWin({ levelId: 'x', afterWin: { key: 'hang' } }, {}, () => n++);
  assert.equal(n, 1);
  const t = c.timers.filter((x) => x.live)[0];
  assert.equal(t.ms, 6000); t.f();
  assert.equal(n, 2, 'after 6 s the buttons come anyway');
});

// ---- level.wrongCue: a small picture cue after the hint, only for the kinds named ----
test('wrongCue: runs the registered cue after a wrong answer of a named kind, not for the others, not for an unknown key', () => {
  const c = page({ id: 's1' }), ui = c.__ui; let n = 0;
  ui.registerWrongCue('k', () => { n++; });
  const lv = { levelId: 'x.L3', wrongCue: { key: 'k', kinds: ['alone'] } };
  ui.afterWrong(lv, null, ['alone']); assert.equal(n, 1);
  ui.afterWrong(lv, null, ['happy']); assert.equal(n, 1, 'another kind: no cue');
  ui.afterWrong(lv, null, []); assert.equal(n, 1);
  ui.afterWrong({ levelId: 'x.L3', wrongCue: { key: 'nobody' } }, null, ['alone']); assert.equal(n, 1);
  ui.afterWrong({ levelId: 'x.L3', wrongCue: { key: 'k' } }, null, ['whatever']); assert.equal(n, 2, 'no kinds named: any wrong answer');
  ui.afterWrong({ levelId: 'x.L1' }, null, ['alone']); assert.equal(n, 2, 'a level without a cue is untouched');
});

test('wrongCue: a cue that throws does not stop the replay of a level that asks for it; a cue for another round on the screen does not run', () => {
  const c = page({ id: 's1' }), ui = c.__ui; let ran = 0;
  c.round = view(false);
  ui.registerWrongCue('bad', () => { throw new Error('x'); });
  ui.registerReplay('r', (x) => { ran++; x.done(); });
  assert.equal(ui.afterWrong({ levelId: 'x.L1', wrongCue: { key: 'bad' }, replay: { key: 'r', kind: 'look', afterWrong: true } }, c.round, ['a']), true);
  assert.equal(ran, 1);
  let n = 0; ui.registerWrongCue('k', () => { n++; });
  ui.afterWrong({ levelId: 'x.L1', wrongCue: { key: 'k' } }, view(false), ['a']);
  assert.equal(n, 0, 'the round on the screen is another one');
});

// ---- prefetch: the pictures of this level and the next are asked for ahead of time; a failure is only a missed head start ----
test('prefetch: this level and the next one (when there is one); a level that is not there or a throw changes nothing', () => {
  const c = page({ id: 's1' }), ui = c.__ui, got = [];
  const have = { 'x.T.L1': 1, 'x.T.L2': 1, 'x.T.L4': 1 };
  c.LE.levels = { get: (id) => (have[id] ? { levelId: id } : null) };
  c.LE.artMap = { forLevel: (l) => [l.levelId + '#a', l.levelId + '#b'] };
  c.LE.glyphs = { preload: (ids) => { got.push(Array.from(ids)); } };
  ui.prefetch('x.T.L1'); assert.deepEqual(got.pop(), ['x.T.L1#a', 'x.T.L1#b', 'x.T.L2#a', 'x.T.L2#b']);
  ui.prefetch('x.T.L2'); assert.deepEqual(got.pop(), ['x.T.L2#a', 'x.T.L2#b'], 'level 3 is not made: only this one');
  ui.prefetch('x.T.L4'); assert.deepEqual(got.pop(), ['x.T.L4#a', 'x.T.L4#b'], 'the last level has no next');
  ui.prefetch('nope'); assert.equal(got.length, 0);
  c.LE.glyphs.preload = () => { throw new Error('x'); };
  assert.doesNotThrow(() => ui.prefetch('x.T.L1'));
  c.LE.artMap = undefined; assert.doesNotThrow(() => ui.prefetch('x.T.L1'));
});
