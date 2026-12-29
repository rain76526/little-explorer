'use strict';
// Chapter 1 random questions: the helper's line for a wrong answer belongs to THIS question. A child who put too many, too few or the wrong thing
// must never hear a sentence of the old fixed levels (math.count.fruit.Ln.hint.*: "exactly three apples" when five were asked, apples when it is bananas).
// Plays the real round: every kind of mistake of every question (4 levels x 3 tiers x 60 seeds) and looks at the sentence round.js picks, and at the
// sentence the story would say for it (story-ui hintLines logic: the question's own line, the question's instruction, or the id itself).
const test = require('node:test');
const assert = require('node:assert/strict');
['ch01'].forEach((c) => require('../../src/content/story-' + c + '.js'));
const L = require('../../src/content/levels.js');
const R = require('../../src/game/round.js');
const V = require('../../src/content/voice-lines.js');
const G = require('../../src/content/ch1-gen.js');
const I = require('../../src/content/level-instances.js');
require('../../src/content/ch1-instances.js');

const P = 'math.count.fruit.';
const FRUIT = { apple: '蘋果', banana: '香蕉' };

// the level of one question (as level-instances.begin makes it) and a wrong arrangement of one kind of mistake
function levelOf(n, tier, seed) { return I.begin(P + 'L' + n, {}, { tier: tier, seed: seed }); }
function mistakes(level) {
  const out = [], slot = level.slots[0].id;
  const free = (it) => it.fixedIn === undefined && !(level.startIn && level.startIn[it.id]);
  const items = level.items.filter(free);
  const goalKind = (level.answer.find((c) => c.kind) || {}).kind;
  const wrong = items.find((it) => goalKind && it.kind !== goalKind);
  if (level.slots.length === 1) {   // levels 1, 3, 4: one place
    out.push(['too few', []]);
    const right = items.filter((it) => !goalKind || it.kind === goalKind);
    out.push(['too many', right.concat(wrong ? [wrong] : []).slice(0, level.slots[0].capacity)]);
    if (wrong) out.push(['wrong kind', [wrong]]);
  }
  return out.map(([name, ids]) => [name, ids.map((x) => (typeof x === 'string' ? x : x.id)), slot]);
}

test('a wrong answer of a random chapter 1 question says only sentences of that question', () => {
  let looked = 0;
  [1, 3, 4].forEach((n) => [1, 2, 3].forEach((tier) => { for (let seed = 1; seed <= 60; seed++) {
    I.forget();
    const level = levelOf(n, tier, seed);
    assert.ok(level, 'question ' + n + '/' + tier + '/' + seed);
    const by = level.voice.hintsBy;
    ['kind', 'extra', 'short'].forEach((k) => {
      const id = by[k];
      assert.ok(id, 'L' + n + ' tier ' + tier + ' seed ' + seed + ' has a line for "' + k + '"');
      assert.ok(!/^math\.count\.fruit\.L\d\.hint\./.test(id), 'L' + n + ' tier ' + tier + ' seed ' + seed + ' "' + k + '" says an old fixed sentence: ' + id);
      assert.ok(V.has(id), id + ' is a voice line');
      looked++;
    });
    if (n === 1) {   // the wrong kind names this question's fruit, and nothing else
      const text = V.textOf(by.kind), f = level.counts && level.counts.kind || (level.answer[0] && level.answer[0].kind);
      assert.ok(text.indexOf(FRUIT[f]) >= 0 && Object.keys(FRUIT).filter((x) => x !== f).every((x) => text.indexOf(FRUIT[x]) < 0), 'L1 kind line: ' + text + ' for ' + f);
    }
    // the real round: the line it picks for each way to be wrong is one of those
    mistakes(level).forEach(([name, ids, slot]) => {
      const round = R.createRound(level, { seed: seed });
      ids.forEach((id) => { const r = round.place(id, slot); });
      const c = round.complete();
      if (c.outcome !== 'wrong') return;
      assert.ok(!/^math\.count\.fruit\.L\d\.hint\./.test(c.hintId || ''), 'L' + n + ' tier ' + tier + ' seed ' + seed + ' (' + name + ') picks ' + c.hintId);
      assert.ok(!c.hintId || Object.keys(by).some((k) => by[k] === c.hintId), 'the round picked a line the question does not own: ' + c.hintId);
      looked++;
    });
  } }));
  assert.ok(looked > 1000, 'looked at ' + looked);
});

test('level 2 and the static fixed levels are untouched by the question hints', () => {
  const lv = levelOf(2, 2, 3);
  assert.equal(lv.voice.hintsBy.kind.indexOf('npc.rabbit.m02.v.hint.kind'), 0);
  const base = L.get(P + 'L1');
  assert.equal(base.voice.hintsBy.short, P + 'L1.hint.2');   // the fixed level keeps its own lines (the old save and the static test setting play it)
});

test('level 3: the shelf with places to spare never sends the child to fill them', () => {
  let spare = 0, exact = 0;
  [1, 2, 3].forEach((tier) => { for (let seed = 1; seed <= 80; seed++) {
    I.forget();
    const lv = levelOf(3, tier, seed), by = lv.voice.hintsBy, more = lv.slots[0].capacity > lv.counts.total;
    assert.equal(V.textOf(by.extra), '咦，架子上好像太多了耶。多的可以拿下來喔。');
    assert.equal(V.textOf(by.kind), '嗯……這裡要放的是紅蘋果喔。你看看桌上，哪些是紅蘋果呀？');
    if (more) { spare++; assert.equal(V.textOf(by.short), '咦，架子上好像還不夠耶。我們再數數看嘛。');
      const said = [].concat(lv.say ? [] : []);   // the entry's "empty places" sentence is not in the story of a shelf with spare places
      const story = I.storyOf(require('../../src/content/stories.js').storyOfLevel(P + 'L3'));
      const texts = story.entry.filter((b) => b.role === 'point').map((b) => V.textOf(b.ids[0]));
      assert.ok(texts.every((t) => t.indexOf('空空的位置') < 0), 'tier ' + tier + ' seed ' + seed + ': ' + texts.join('|')); }
    else { exact++; assert.equal(V.textOf(by.short), '咦，還有哪裡是空的呀？紅蘋果要回到空的位置喔。'); }
  } });
  assert.ok(spare > 20 && exact > 20, spare + '/' + exact);
});

test('level 4: a leaf in the basket says so first (not "too few"); level 2 cards left on the table say they have not gone home', () => {
  for (let seed = 1; seed <= 30; seed++) {
    I.forget();
    const lv = levelOf(4, 2, seed), R = require('../../src/game/round.js');
    const rd = R.createRound(lv, { seed: 1 }), leaf = lv.items.find((it) => it.kind === 'leaf');
    rd.tap(leaf.id, 'basket');
    const r = rd.complete();
    assert.equal(r.outcome, 'wrong');
    assert.equal(V.textOf(r.hintId), '咦，籃子裡有葉子耶。葉子不是水果，要拿出來喔。', 'seed ' + seed);
  }
  I.forget();
  assert.equal(V.textOf(levelOf(2, 1, 3).voice.hintsBy.short), '還有水果沒有回家耶。看看籃子上的圖案，把它放進去吧。');
  assert.equal(V.textOf(levelOf(2, 2, 3).voice.hintsBy.short), '還有圖卡沒有回家耶。看看籃子上的圖案，把它放進去吧。');
  assert.equal(V.textOf(levelOf(2, 3, 3).voice.hintsBy.short), '還有圖卡沒有回家耶。看看籃子上的圖案，把它放進去吧。');
});
