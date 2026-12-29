'use strict';
// Schema v9 (the sea chapter): the v8 rules plus one field, `song` (the last song of chapter 6), which is never judged: a save with a missing,
// empty or wrong song is as valid as one with a good song. The key is explorer-v9; explorer-v8 and older are only read.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../src/domain/save.js');
const T = require('../../src/domain/tasks.js');

const D = '2026-12-29T00:00:00.000Z';
const v9 = (o) => Object.assign(S.freshSaveV9(), o);
const won = (taskId, stars) => { const l = {}; T.levelIdsOf(taskId).forEach((id) => { l[id] = { bestStars: stars || 1, coinsEarned: 1 }; }); return l; };

test('v9: a fresh save is a valid v9 with song null; the key is explorer-v9; the current key and the fresh save are v9', () => {
  const f = S.freshSaveV9();
  assert.equal(f.schemaVersion, 9); assert.equal(f.song, null); assert.equal(S.SAVE_KEY_V9, 'explorer-v9'); assert.equal(S.SAVE_KEY, 'explorer-v9');
  assert.equal(S.validateV9(f), true); assert.equal(S.classify(f), 'v9');
  assert.equal(S.freshSave().schemaVersion, 9);
  f.coins = 5;
  assert.equal(S.freshSaveV9().coins, 0, 'fresh saves share nothing');
});

test('v9: the song is never judged - missing, null, empty, a wrong shape or a text all leave a valid save (never "damaged")', () => {
  const f = S.freshSaveV9(); delete f.song;
  assert.equal(S.classify(f), 'v9', 'a missing song');
  [null, [], {}, 'x', 7, true, [1, 2, 3], { cells: 'no' }, ['bell', 'drum', 'clap', 'bell', 'drum', 'clap'], { cells: ['bell'] }].forEach((song) => {
    assert.equal(S.classify(v9({ song })), 'v9', JSON.stringify(song));
    assert.equal(S.validateV9(v9({ song })), true);
  });
});

test('v9: the v8 rules still hold (a broken coin count, a gem without its levels, an unknown field)', () => {
  assert.equal(S.classify(v9({ coins: -1 })), 'damaged');
  assert.equal(S.classify(v9({ gems: { creative: { date: D, source: 'chapter:sea.concert' } } })), 'damaged', 'a sea gem without its four levels');
  assert.equal(S.classify(v9({ levels: won('sea.concert'), gems: { creative: { date: D, source: 'chapter:sea.concert' } } })), 'v9');
  assert.equal(S.classify(v9({ gems: { creative: { date: D, source: 'home' } } })), 'v9', 'the old home gem stays valid for ever');
  assert.equal(S.classify(v9({ levels: won('home.make-together'), gems: { creative: { date: D, source: 'chapter:home.make-together' } } })), 'v9', 'and so does the old chapter gem');
  assert.equal(S.classify(v9({ surprise: 1 })), 'unsupported');
  assert.equal(S.classify(Object.assign(S.freshSaveV9(), { schemaVersion: 10 })), 'future');
  assert.equal(S.classify(Object.assign(S.freshSaveV8())), 'v8', 'a v8 text is still a v8');
});

test('v9: eight migration fingerprints are allowed (v8Fingerprint) and at least one must be set when a note exists', () => {
  const note = (o) => Object.assign({ v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: null, v5Fingerprint: null, v6Fingerprint: null, v7Fingerprint: null, v8Fingerprint: null, at: D }, o);
  assert.equal(S.classify(v9({ migration: note({ v8Fingerprint: 'abcd1234-10' }) })), 'v9');
  assert.equal(S.classify(v9({ migration: note({}) })), 'damaged');
  assert.equal(S.classify(v9({ migration: note({ v8Fingerprint: '' }) })), 'damaged');
});

test('v9: a record in the sea area is valid (the area and the task are known)', () => {
  const id = 'sea.concert.L1';
  const rec = { area: 'sea', taskId: 'sea.concert', levelId: id, instanceId: 'sea.concert.L1@t-1-aaaaaa', attempts: 1, date: D };
  assert.equal(S.classify(v9({ records: [rec], levels: { [id]: { bestStars: 3, coinsEarned: 5 } } })), 'v9');
});
