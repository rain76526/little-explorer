// Level 4 (the wind): the question comes from the child's saved song; a missing or damaged song is the default song; the level's story says the right request; the sentences.
const test = require('node:test'), assert = require('node:assert');
const I = require('../../src/content/wind-instances.js');
const inst = require('../../src/content/level-instances.js');
const S = require('../../src/domain/song.js');
const V = require('../../src/content/voice-lines-ch06sea.js');
require('../../src/content/levels-ch06sea.js');

test('a saved song is the song of the question; a missing or damaged one is the default song', () => {
  const mine = ['bell', 'bell', 'drum', 'clap', 'shaker', 'drum'];
  [1, 2, 3].forEach((t) => {
    assert.deepStrictEqual(I.make(t, 3, null, { song: mine }).wind.song, mine);
    assert.strictEqual(I.make(t, 3, null, { song: mine }).wind.custom, true);
    [undefined, null, 'x', [], ['bell'], ['bell', 'bell', 'bell', 'bell', 'bell', 'flute'], { 0: 'bell' }].forEach((bad) => {
      const q = I.make(t, 3, null, { song: bad });
      assert.deepStrictEqual(q.wind.song, S.defaultSong(), JSON.stringify(bad));
      assert.strictEqual(q.wind.custom, false);
    });
    assert.deepStrictEqual(I.make(t, 3, null, null).wind.song, S.defaultSong());
    assert.deepStrictEqual(I.make(t, 3, null).wind.song, S.defaultSong());
  });
});

test('the state is not changed by making a question (level 4 never writes the song)', () => {
  const st = { song: ['clap', 'clap', 'clap', 'clap', 'clap', 'clap'] }, copy = JSON.stringify(st);
  [1, 2, 3].forEach((t) => I.make(t, 9, null, st));
  assert.strictEqual(JSON.stringify(st), copy);
});

test('the wording of two or more empty cells is the script\'s own sentence', () => {
  assert.strictEqual(V.WORDS.s4.react.gapMany, '歌裡面空了幾格，可以請你幫我想辦法嗎？');
  assert.strictEqual(V.WORDS.s4.react.gapOne, '歌裡面空了一格，可以請你幫我想辦法嗎？');
});

test('level-instances hands the state to the maker', () => {
  const lv = inst.begin('sea.concert.L4', { song: ['drum', 'drum', 'drum', 'drum', 'drum', 'drum'], levels: {} }, { tier: 2, seed: 4 });
  assert.ok(lv && lv.wind);
  assert.deepStrictEqual(lv.wind.song, ['drum', 'drum', 'drum', 'drum', 'drum', 'drum']);
});
