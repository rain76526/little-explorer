'use strict';
// The twelve story levels (wash hands, help a friend, grow a plant): data checks plus every possible way a child
// can fill the slots, played through the engine and counted against LEVEL-SPEC-20.md section 5.5.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../../src/game/round.js');
const L = require('../../src/content/levels.js');
const VL = require('../../src/content/voice-lines.js');
const T = require('../../src/domain/tasks.js');

const WASH = 'story.sequence.wash-hands', SOCIAL = 'story.social.help-friend', GROW = 'story.cause-effect.grow-plant';
const lvl = (task, n) => L.get(task + '.L' + n);
const ALL = [WASH, SOCIAL, GROW].flatMap((t) => [1, 2, 3, 4].map((n) => t + '.L' + n));

// every way to fill every slot with a different candidate that the slot accepts; returns [wins, total]
function fillings(level) {
  let total = 0, wins = 0;
  (function go(i, used) {
    if (i === level.slots.length) {
      total += 1;
      const r = R.createRound(level, { seed: 1 });
      level.slots.forEach((s, k) => { if (r.place(used[k], s.id).action === 'rejected') throw new Error('rejected'); });
      if (r.complete().outcome === 'correct') wins += 1;
      return;
    }
    const s = level.slots[i];
    level.items.forEach((it) => {
      if (used.includes(it.id)) return;
      if (s.accepts && !s.accepts.includes(it.group)) return;
      go(i + 1, used.concat(it.id));
    });
  })(0, []);
  return [wins, total];
}
const labelsOfSolution = (level) => {
  const c = level.answer[0];
  const pairs = c.type === 'sequence' ? c.slots.map((s, i) => [s, c.expect[i]]) : c.pairs.map((p) => [p.slot, p.kind]);
  return pairs.map(([, kind]) => level.items.find((i) => i.kind === kind).label);
};

test('the twelve story levels exist, are playable descriptions and have every voice line', () => {
  assert.deepEqual(ALL.filter((id) => !L.has(id)), []);
  ALL.forEach((id) => {
    const l = L.get(id);
    assert.equal(R.checkLevel(l), true, id);
    assert.equal(T.isKnownLevelId(id), true);
    [].concat(l.voice.instruction, l.voice.complete, l.voice.correct, l.voice.hints, l.items.map((i) => i.voice)).forEach((v) => assert.equal(VL.has(v), true, id + ' ' + v));
    assert.equal(l.provisional, undefined, 'no provisional levels are left');
  });
});

test('spec 5.5: how many fillings win, of all the fillings a child can submit', () => {
  const expected = {
    [WASH]: [[1, 24], [1, 120], [1, 360], [1, 720]],
    [SOCIAL]: [[1, 16], [1, 30], [1, 24], [1, 24]],
    [GROW]: [[1, 16], [1, 24], [1, 24], [1, 720]]
  };
  Object.keys(expected).forEach((task) => expected[task].forEach((e, i) => assert.deepEqual(fillings(lvl(task, i + 1)), e, task + '.L' + (i + 1))));
});

test('the three-tries chance of the spec formula, from those counts', () => {
  const pct = (w, t) => (100 * Math.min(1, 3 * w / t)).toFixed(2);
  assert.deepEqual([pct(1, 24), pct(1, 120), pct(1, 360), pct(1, 720)], ['12.50', '2.50', '0.83', '0.42']);
  assert.deepEqual([pct(1, 16), pct(1, 30), pct(1, 24), pct(1, 24)], ['18.75', '10.00', '12.50', '12.50']);
});

test('the right answers, read back as words, are the ones the spec names', () => {
  assert.deepEqual(labelsOfSolution(lvl(WASH, 1)), ['開水', '搓肥皂', '沖乾淨', '擦乾']);
  assert.deepEqual(labelsOfSolution(lvl(WASH, 2)), ['捲袖子', '弄濕雙手', '搓肥皂', '沖乾淨', '擦乾']);
  assert.deepEqual(labelsOfSolution(lvl(WASH, 3)), ['開水', '搓肥皂', '沖乾淨', '擦乾']);
  assert.deepEqual(labelsOfSolution(lvl(WASH, 4)), ['捲袖子', '開水', '搓肥皂', '沖洗', '關水', '擦乾']);
  assert.deepEqual(labelsOfSolution(lvl(SOCIAL, 2)), ['問他還好嗎', '找大人幫忙']);
  assert.deepEqual(labelsOfSolution(lvl(SOCIAL, 3)), ['問候', '找大人', '陪他站起來']);
  assert.deepEqual(labelsOfSolution(lvl(SOCIAL, 4)), ['關心擦傷的朋友', '找老師（擦傷）', '陪找不到媽媽的朋友留在原地', '找老師（找家人）']);
  assert.deepEqual(labelsOfSolution(lvl(GROW, 2)), ['放進泥土', '澆水', '發芽']);
  assert.deepEqual(labelsOfSolution(lvl(GROW, 3)), ['澆水', '移到陽光', '找大人']);
  assert.deepEqual(labelsOfSolution(lvl(GROW, 4)), ['種子入土', '澆水', '泥土變濕', '發芽', '長葉開花']);
  const q1 = lvl(SOCIAL, 1).answer.map((c) => lvl(SOCIAL, 1).items.find((i) => i.kind === c.kinds[0]).label);
  assert.deepEqual(q1, ['問他還好嗎', '找老師']);
  const q2 = lvl(GROW, 1).answer.map((c) => lvl(GROW, 1).items.find((i) => i.kind === c.kinds[0]).label);
  assert.deepEqual(q2, ['澆水', '泥土變濕']);
});

test('every candidate has its own kind, so a different wrong choice is a different mistake', () => {
  ALL.forEach((id) => { const kinds = L.get(id).items.map((i) => i.kind); assert.equal(new Set(kinds).size, kinds.length, id); });
});

test('sorting levels: the first wrong order keeps the cards, a repeat costs nothing, the third different order fails', () => {
  const l = lvl(WASH, 1), r = R.createRound(l, { seed: 3 });
  const put = (order) => order.forEach((k, i) => r.place(k, 'step-' + (i + 1)));
  put(['soap', 'water', 'rinse', 'dry']);
  let c = r.complete();
  assert.deepEqual([c.outcome, VL.textOf(c.speak[0])], ['wrong', '先找開始的動作。']);
  assert.deepEqual(r.view().slots.map((s) => s.items[0].id), ['soap', 'water', 'rinse', 'dry'], 'the cards stay where they were put');
  assert.equal(r.complete().repeated, true);
  put(['dry', 'water', 'soap', 'rinse']);
  c = r.complete();
  assert.deepEqual([c.outcome, VL.textOf(c.speak[0])], ['wrong', '肥皂要在水後面，擦乾要最後。']);
  put(['rinse', 'dry', 'soap', 'water']);
  assert.equal(r.complete().outcome, 'failed');
});

test('sorting levels: done is blocked until every position holds a card, with the reason', () => {
  const l = lvl(WASH, 4), r = R.createRound(l, { seed: 4 });
  ['sleeve', 'water', 'soap'].forEach((k, i) => r.place(k, 'step-' + (i + 1)));
  assert.deepEqual([r.view().canComplete, r.view().need], [false, 3]);
  assert.equal(r.complete().outcome, 'not-ready');
});

test('wash L3: the two cards that are not washing can be placed (and are wrong); taking them out is free; the right four win', () => {
  const l = lvl(WASH, 3), r = R.createRound(l, { seed: 5 });
  ['water', 'soap', 'rinse', 'bread'].forEach((k, i) => r.place(k, 'step-' + (i + 1)));
  assert.equal(r.complete().outcome, 'wrong');
  r.place('dry', 'step-4');                        // replaces the bread: it goes back to the box
  assert.equal(r.view().tray.some((i) => i.id === 'bread'), true);
  assert.equal(r.complete().outcome, 'correct');
});

test('social L1 / grow L1: the two questions share one screen, each slot takes only its own candidates, one done judges both', () => {
  [SOCIAL, GROW].forEach((task) => {
    const l = lvl(task, 1);
    assert.deepEqual(l.groups.map((g) => g.id), ['first', 'second']);
    assert.deepEqual(l.slots.map((s) => s.accepts[0]), ['first', 'second']);
    assert.equal(l.items.filter((i) => i.group === 'first').length, 4);
    assert.equal(l.items.filter((i) => i.group === 'second').length, 4);
    const r = R.createRound(l, { seed: 6 });
    const firstWrong = l.items.find((i) => i.group === 'first' && !l.answer[0].kinds.includes(i.kind));
    assert.equal(r.place(firstWrong.id, 'second').action, 'rejected');
    r.tap(l.items.find((i) => i.kind === l.answer[0].kinds[0]).id);
    assert.deepEqual([r.view().canComplete, r.view().need], [false, 1], 'one question answered is not enough');
    r.tap(l.items.find((i) => i.kind === l.answer[1].kinds[0]).id);
    assert.equal(r.complete().outcome, 'correct');
  });
});

test('social L1 / grow L1: a right first answer with a wrong second one is judged wrong and keeps both choices', () => {
  const l = lvl(SOCIAL, 1), r = R.createRound(l, { seed: 7 });
  r.tap('s1-ask'); r.tap('s2-far');
  const c = r.complete();
  assert.deepEqual([c.outcome, VL.textOf(c.speak[0])], ['wrong', '先看看朋友的臉。']);
  assert.deepEqual(r.view().slots.map((s) => s.items[0].id), ['s1-ask', 's2-far']);
});

test('social L3 / grow L3: the extra action card (run away, pull out the seed) can go on a situation and is wrong; it stays out of the right answer', () => {
  [[SOCIAL, 'runaway'], [GROW, 'pull2']].forEach(([task, extra]) => {
    const l = lvl(task, 3), r = R.createRound(l, { seed: 8 });
    assert.equal(l.items.length, 4);
    assert.equal(l.slots.length, 3);
    const right = l.answer[0].pairs;
    right.slice(0, 2).forEach((p) => r.place(p.kind, p.slot));
    assert.equal(r.place(extra, right[2].slot).action, 'placed', 'not blocked by the machine');
    assert.equal(r.complete().outcome, 'wrong');
    r.place(right[2].kind, right[2].slot);
    assert.equal(r.view().tray.some((i) => i.id === extra), true, 'the extra card is back in the box');
    assert.equal(r.complete().outcome, 'correct');
  });
});

test('social L4: two separate teacher cards; both in one situation, or swapped between situations, is wrong at done (nothing blocks it)', () => {
  const l = lvl(SOCIAL, 4);
  assert.deepEqual(l.layout.map((b) => b.slots), [['a1', 'a2'], ['b1', 'b2']]);
  assert.equal(l.items.filter((i) => /找老師/.test(i.label)).length, 2);
  const tryIt = (a1, a2, b1, b2) => { const r = R.createRound(l, { seed: 9 }); [['a1', a1], ['a2', a2], ['b1', b1], ['b2', b2]].forEach(([s, k]) => assert.equal(r.place(k, s).action, 'placed')); return r.complete().outcome; };
  assert.equal(tryIt('care-a', 'teacher-a', 'stay-b', 'teacher-b'), 'correct');
  assert.equal(tryIt('care-a', 'teacher-a', 'teacher-b', 'stay-b'), 'wrong', 'order inside a situation matters');
  assert.equal(tryIt('care-a', 'teacher-b', 'stay-b', 'teacher-a'), 'wrong', 'teacher cards in the wrong situations');
  assert.equal(tryIt('teacher-a', 'teacher-b', 'care-a', 'stay-b'), 'wrong', 'both teacher cards in one situation');
});

test('grow L2 / L4: the distractor (take the seed away, pull it out) is the one card that never belongs', () => {
  [[GROW, 2, 'remove'], [GROW, 4, 'pull2']].forEach(([t, n, bad]) => {
    const l = lvl(t, n);
    assert.equal(l.answer[0].expect.includes(bad), false);
    assert.equal(l.items.some((i) => i.kind === bad), true);
  });
});

test('hints are the two sentences of the spec table, in order, for every story level', () => {
  const expect = {
    [WASH + '.L1']: ['先找開始的動作。', '肥皂要在水後面，擦乾要最後。'],
    [WASH + '.L4']: ['袖子先捲起來才不會濕。', '關水後才拿毛巾擦乾。'],
    [SOCIAL + '.L2']: ['他說痛了，不能自己硬拉。', '先關心，再找能幫忙的大人。'],
    [SOCIAL + '.L3']: ['先看他的表情和身體。', '擦傷要讓大人知道，跑走不是幫忙。'],
    [GROW + '.L3']: ['先觀察哪裡不一樣。', '每個問題有適合的幫忙方法，拔出種子不是照顧。'],
    [GROW + '.L4']: ['植物要留在泥土裡。', '澆水後先看到泥土變濕，接著才會發芽、長葉開花。']
  };
  Object.keys(expect).forEach((id) => assert.deepEqual(L.get(id).voice.hints.map((h) => VL.textOf(h)), expect[id], id));
  ALL.forEach((id) => assert.equal(L.get(id).voice.hints.length, 2));
});

test('two-question levels speak both questions, in order', () => {
  assert.deepEqual(lvl(SOCIAL, 1).voice.instruction.map((i) => VL.textOf(i)), ['朋友跌倒了，第一步你會怎麼做？', '關心朋友後，下一步怎麼做？']);
  assert.deepEqual(lvl(GROW, 1).voice.instruction.map((i) => VL.textOf(i)), ['種子口渴了，你會幫它做什麼？', '澆水後，哪個變化會先發生？']);
  assert.equal(VL.textOf(lvl(WASH, 2).voice.instruction), '這次有五個步驟：捲袖子、弄濕手、搓泡泡、沖乾淨、擦乾，請排好。');
});

test('random tapping: a story level is not walked through at three stars more than the single-guess chance (plus noise)', () => {
  const rng = R.mulberry32(41);
  ALL.forEach((id) => {
    const l = L.get(id), N = 800;
    let won3 = 0, won = 0;
    for (let n = 0; n < N; n++) {
      const r = R.createRound(l, { seed: Math.floor(rng() * 4294967296) });
      for (let k = 0; k < 150 && r.view().status === 'playing'; k++) {
        const v = r.view();
        if (v.canComplete && rng() < 0.3) r.complete();
        else r.place(l.items[Math.floor(rng() * l.items.length)].id, l.slots[Math.floor(rng() * l.slots.length)].id);
      }
      const v = r.view();
      if (v.status === 'won') { won += 1; if (v.wrongCount === 0) won3 += 1; }
    }
    assert.equal(won3 / N < 0.25, true, id + ' three stars ' + won3 / N);
    assert.equal(won / N < 0.7, true, id + ' any win ' + won / N);
  });
});

test('the two-question levels have their own completion line, in the words of the spec', () => {
  assert.equal(VL.textOf(lvl(SOCIAL, 1).voice.complete), '兩步都選好，按綠色的勾勾。');   // was 按完成 in the spec: the button is a green tick picture now
  assert.equal(VL.textOf(lvl(GROW, 1).voice.complete), '兩個答案都選好，按綠色的勾勾。');
  ALL.filter((id) => !/\.L1$/.test(id) || id.startsWith(WASH)).forEach((id) => assert.equal(L.get(id).voice.complete, 'common.complete-choice', id));
});

test('two-question levels: every part has a heading icon, and each slot accepts exactly one part (so the screen can put the slot beside its own cards)', () => {
  [lvl(SOCIAL, 1), lvl(GROW, 1)].forEach((l) => {
    assert.equal(l.groups.length, 2);
    l.groups.forEach((g) => assert.ok(g.glyph && g.label, l.levelId + ' ' + g.id));
    l.slots.forEach((s) => {
      assert.equal(s.accepts.length, 1, l.levelId + ' ' + s.id);
      assert.ok(l.groups.some((g) => g.id === s.accepts[0]));
      assert.ok(!/[0-9]️?⃣/.test(String(s.glyph || '')), 'no number box on ' + s.id);
    });
    // each part has candidates of its own
    l.groups.forEach((g) => assert.ok(l.items.filter((c) => c.group === g.id).length >= 2));
  });
});

test('story cards are sentences: every story level reads a touched card (speakItems); the picture levels of fruit and forest do not', () => {
  ALL.forEach((id) => assert.equal(L.get(id).speakItems, true, id));
  L.ids().filter((id) => !id.startsWith('story.') && !id.startsWith('cloudhouse.'))   /* the finale reads the villager of level 1 and the lights of level 3 */.forEach((id) => assert.notEqual(L.get(id).speakItems, true, id));
});
