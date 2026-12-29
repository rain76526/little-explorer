'use strict';
// Schema v7 (the story flow: prologueSeen and one ceremonyDone per chapter): shape, classify, the fresh save.
// The rules layer judges the shape only. Which chapters exist is the content's business, so an unknown but
// well-formed chapter id must never make a save damaged.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../src/domain/save.js');

const D = '2026-12-24T00:00:00.000Z';
const clone = (o) => JSON.parse(JSON.stringify(o));
const v7 = (o) => Object.assign(S.freshSaveV7(), o);

test('v7: a fresh save is a valid v7 with the prologue not seen and no chapters; fresh saves share nothing', () => {
  const f = S.freshSaveV7();
  assert.equal(f.schemaVersion, 7);
  assert.deepEqual(f.story, { prologueSeen: false, chapters: {} });
  assert.deepEqual(f.gems, {}); assert.deepEqual(f.tree, { restoredOn: null });
  assert.equal(S.validateV7(f), true); assert.equal(S.classify(f), 'v7');
  f.story.chapters.ch01 = { ceremonyDone: D }; f.story.prologueSeen = true;
  assert.deepEqual(S.freshSaveV7().story, { prologueSeen: false, chapters: {} });
  assert.equal(S.SAVE_KEY_V7, 'explorer-v7');
});

test('v7: valid story shapes', () => {
  assert.equal(S.classify(v7({ story: { prologueSeen: true, chapters: { ch01: { ceremonyDone: D }, ch02: { ceremonyDone: null } } } })), 'v7');
});

test('v7: a well-formed chapter id nobody knows is NOT damaged (the rules layer does not depend on stories.js)', () => {
  const s = v7({ story: { prologueSeen: false, chapters: { ch07: { ceremonyDone: D }, ch99: { ceremonyDone: null } } } });
  assert.equal(S.validateV7(s), true); assert.equal(S.classify(s), 'v7');
});

test('v7: bad story shapes are damaged', () => {
  const bad = [
    undefined, null, [], 'x', 1,
    { chapters: {} }, { prologueSeen: false },
    { prologueSeen: 'yes', chapters: {} }, { prologueSeen: 1, chapters: {} }, { prologueSeen: null, chapters: {} },
    { prologueSeen: false, chapters: [] }, { prologueSeen: false, chapters: null },
    { prologueSeen: false, chapters: { ch1: { ceremonyDone: null } } },
    { prologueSeen: false, chapters: { chapter1: { ceremonyDone: null } } },
    { prologueSeen: false, chapters: { CH01: { ceremonyDone: null } } },
    { prologueSeen: false, chapters: { ch001: { ceremonyDone: null } } },
    { prologueSeen: false, chapters: { ch01: null } }, { prologueSeen: false, chapters: { ch01: [] } },
    { prologueSeen: false, chapters: { ch01: {} } },
    { prologueSeen: false, chapters: { ch01: { ceremonyDone: '' } } },
    { prologueSeen: false, chapters: { ch01: { ceremonyDone: 5 } } },
    { prologueSeen: false, chapters: { ch01: { ceremonyDone: true } } },
    { prologueSeen: false, chapters: { ch01: { ceremonyDone: 'not a date' } } }
  ];
  bad.forEach((story, i) => {
    const s = S.freshSaveV7(); if (story === undefined) delete s.story; else s.story = story;
    assert.equal(S.validateV7(s), false, 'case ' + i); assert.equal(S.classify(s), 'damaged', 'case ' + i);
  });
});

test('v7: unknown fields (also inside story) are unsupported, not damaged', () => {
  const a = S.freshSaveV7(); a.extra = 1; assert.equal(S.classify(a), 'unsupported');
  const b = S.freshSaveV7(); b.story.extra = 1; assert.equal(S.classify(b), 'unsupported');
  const c = S.freshSaveV7(); c.story.chapters.ch01 = { ceremonyDone: null, extra: 1 }; assert.equal(S.classify(c), 'unsupported');
  const d = S.freshSaveV7(); d.story.extra = 1; d.story.chapters.ch01 = { ceremonyDone: 5 }; assert.equal(S.classify(d), 'damaged', 'unknown + broken -> damaged');
});

test('v7: the v6 rules still hold inside v7 (gems, tree, hero, six migration fingerprints)', () => {
  const g = S.freshSaveV7(); g.gems.math = { date: D, source: 'task:math.count.fruit' }; // levels not won
  assert.equal(S.classify(g), 'damaged');
  const t = S.freshSaveV7(); t.tree.restoredOn = D; assert.equal(S.classify(t), 'damaged');
  const h = S.freshSaveV7(); h.hero.gender = 'x'; assert.equal(S.classify(h), 'damaged');
  const m = S.freshSaveV7(); m.migration = { v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: null, v5Fingerprint: null, v6Fingerprint: 'abcdef12-9', at: D };
  assert.equal(S.classify(m), 'v7');
  const n = clone(m); n.migration.v6Fingerprint = null; assert.equal(S.classify(n), 'damaged', 'a migration note names at least one source');
  const o = clone(m); o.migration.v6Fingerprint = ''; assert.equal(S.classify(o), 'damaged');
});

test('v7: schemaVersion above 9 is future; 6 is still judged by the v6 rules', () => {
  const f = S.freshSaveV7(); f.schemaVersion = 10; assert.equal(S.classify(f), 'future');
  const six = S.freshSaveV6(); assert.equal(S.classify(six), 'v6');
  const six2 = S.freshSaveV6(); six2.story = { prologueSeen: false, chapters: {} }; assert.equal(S.classify(six2), 'unsupported', 'v6 does not know story');
});
