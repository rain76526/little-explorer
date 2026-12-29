'use strict';
// Schema v8 (the mainline chapters): a chapter entry is { ceremonyDone, mainlineCeremonyDone }, a gem may also come from
// 'chapter:<new task>', and the new tasks / areas / levels are known. Nothing a v7 save holds may stop being valid.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../src/domain/save.js');
const G = require('../../src/domain/gems.js');
const T = require('../../src/domain/tasks.js');

const D = '2026-12-25T00:00:00.000Z';
const v8 = (o) => Object.assign(S.freshSaveV8(), o);
const won = (taskId, stars) => { const l = {}; T.levelIdsOf(taskId).forEach((id) => { l[id] = { bestStars: stars || 1, coinsEarned: 1 }; }); return l; };

test('v8: a fresh save is a valid v8; the key is explorer-v8; fresh saves share nothing', () => {
  const f = S.freshSaveV8();
  assert.equal(f.schemaVersion, 8); assert.equal(S.SAVE_KEY_V8, 'explorer-v8');
  assert.equal(S.validateV8(f), true); assert.equal(S.classify(f), 'v8');
  assert.deepEqual(f.story, { prologueSeen: false, chapters: {} });
  f.story.chapters.ch01 = { ceremonyDone: D, mainlineCeremonyDone: null };
  assert.deepEqual(S.freshSaveV8().story.chapters, {});
});

test('v8: a chapter entry has both flags, each null or a date; anything else is damaged; an unknown flag is unsupported', () => {
  const ok = [{ ceremonyDone: D, mainlineCeremonyDone: null }, { ceremonyDone: null, mainlineCeremonyDone: D }, { ceremonyDone: null, mainlineCeremonyDone: null }];
  ok.forEach((c) => assert.equal(S.classify(v8({ story: { prologueSeen: true, chapters: { ch02: c } } })), 'v8'));
  const bad = [{ ceremonyDone: D }, { mainlineCeremonyDone: D }, {}, { ceremonyDone: D, mainlineCeremonyDone: 'x' }, { ceremonyDone: '', mainlineCeremonyDone: null }, { ceremonyDone: 1, mainlineCeremonyDone: null }, { ceremonyDone: null, mainlineCeremonyDone: undefined }];
  bad.forEach((c) => assert.equal(S.classify(v8({ story: { prologueSeen: true, chapters: { ch02: c } } })), 'damaged', JSON.stringify(c)));
  assert.equal(S.classify(v8({ story: { prologueSeen: true, chapters: { ch02: { ceremonyDone: null, mainlineCeremonyDone: null, extra: 1 } } } })), 'unsupported');
  assert.equal(S.classify(v8({ story: { prologueSeen: true, chapters: { ch99: { ceremonyDone: null, mainlineCeremonyDone: null } } } })), 'v8', 'an unknown well-formed chapter id is kept');
});

test('v8: schemaVersion 9 is the future; an unknown top-level field is unsupported; a v7 shape claiming 8 is damaged', () => {
  assert.equal(S.classify({ schemaVersion: 10, whatever: 1 }), 'future');
  assert.equal(S.classify(Object.assign(S.freshSaveV8(), { extra: 1 })), 'unsupported');
  assert.equal(S.classify(Object.assign(S.freshSaveV7(), { schemaVersion: 8, story: { prologueSeen: false, chapters: { ch01: { ceremonyDone: D } } } })), 'damaged');
});

test('v8: the migration note names seven fingerprints (v7 included); all null is damaged', () => {
  const fp = { v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: null, v5Fingerprint: null, v6Fingerprint: null, v7Fingerprint: 'abc-1', at: D };
  assert.equal(S.classify(v8({ migration: fp })), 'v8');
  assert.equal(S.classify(v8({ migration: Object.assign({}, fp, { v7Fingerprint: null }) })), 'damaged');
  assert.equal(S.classify(v8({ migration: Object.assign({}, fp, { v7Fingerprint: '' }) })), 'damaged');
});

test('the six new tasks are known: 24 level ids, their areas are known, and a record or a level of them is valid', () => {
  const ids = ['story.forest.return-home', 'story.storyhouse.complete-stories', 'story.garden.help-friends', 'story.farm.care-life', 'home.make-together', 'cloudhouse.restore-star'];
  assert.equal(ids.length, 6);
  const lv = ids.reduce((a, t) => a.concat(T.levelIdsOf(t)), []);
  assert.equal(lv.length, 24); assert.equal(new Set(lv).size, 24);
  ['forest', 'storyhouse', 'garden', 'farm', 'home', 'cloudhouse'].forEach((a) => assert.ok(T.AREAS.includes(a), a));
  assert.deepEqual(T.byArea('story').map((d) => d.id), ['story.sequence.wash-hands', 'story.social.help-friend', 'story.cause-effect.grow-plant'], 'story area is still only the three old tasks');
  const s = v8({ levels: won('story.forest.return-home') });
  assert.equal(S.classify(s), 'v8');
});

test('gem sources: the old ones stay valid for ever; the new chapter: ones need the four levels of that new task', () => {
  // old sources
  assert.equal(S.classify(v8({ levels: won('logic.pattern.abab'), gems: { cognition: { date: D, source: 'task:logic.pattern.abab' } } })), 'v8');
  assert.equal(S.classify(v8({ gems: { creative: { date: D, source: 'home' } } })), 'v8');
  // new sources, with their levels
  const pairs = [['cognition', 'story.forest.return-home'], ['language', 'story.storyhouse.complete-stories'], ['social', 'story.garden.help-friends'], ['nature', 'story.farm.care-life'], ['creative', 'home.make-together']];
  pairs.forEach(([g, t]) => {
    assert.equal(S.classify(v8({ levels: won(t), gems: { [g]: { date: D, source: 'chapter:' + t } } })), 'v8', g);
    assert.equal(S.classify(v8({ gems: { [g]: { date: D, source: 'chapter:' + t } } })), 'damaged', g + ' without its levels');
  });
  // a source that belongs to another gem, an unknown one, math from a chapter
  assert.equal(S.classify(v8({ levels: won('story.forest.return-home'), gems: { language: { date: D, source: 'chapter:story.forest.return-home' } } })), 'damaged');
  assert.equal(S.classify(v8({ gems: { math: { date: D, source: 'chapter:story.forest.return-home' } } })), 'damaged');
  assert.equal(S.classify(v8({ gems: { cognition: { date: D, source: 'whatever' } } })), 'damaged');
  assert.equal(S.classify(v8({ levels: won('cloudhouse.restore-star'), gems: { cognition: { date: D, source: 'chapter:cloudhouse.restore-star' } } })), 'damaged', 'the finale gives no gem');
  assert.equal(G.sourcesOfGem('math').length, 1);
});

test('areas: a record in a new area is valid in v8 only; v1 to v7 judge records by the three first areas', () => {
  const rec = { area: 'forest', taskId: 'story.forest.return-home', levelId: 'story.forest.return-home.L1', instanceId: 'story.forest.return-home.L1@t-1-aaaaaa', attempts: 1, date: D };
  assert.equal(S.classify(v8({ records: [rec], levels: { 'story.forest.return-home.L1': { bestStars: 3, coinsEarned: 5 } } })), 'v8');
  assert.equal(S.classify(Object.assign(S.freshSaveV7(), { records: [rec], levels: { 'story.forest.return-home.L1': { bestStars: 3, coinsEarned: 5 } } })), 'damaged');
  assert.deepEqual(T.LEGACY_AREAS.slice(), ['math', 'logic', 'story']);
  assert.equal(T.LEGACY_DEFINITIONS.length, 5);
});
