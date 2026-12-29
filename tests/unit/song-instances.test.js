// Chapter 6, level 3: the how-to-play sentences follow the question. Tier 1 (only little moons on the cells) says the script's own sentence cut short (no sun part, no new words);
// tiers 2 and 3 say the whole story as it is. The sentence exists in the lines table and reads as the script says.
const test = require('node:test');
const assert = require('node:assert');
const G = require('../../src/content/song-gen.js');
const I = require('../../src/content/song-instances.js');
const V = require('../../src/content/voice-lines-ch06sea.js');

const story = { entry: [{ ids: ['a'], role: 'problem' }, { ids: ['b1'], role: 'point' }, { ids: ['b2'], role: 'point' }, { ids: ['c'], role: 'finish' }] };

test('tier 1 swaps only the second point sentence for the moon-only one', () => {
  for (let seed = 1; seed < 40; seed++) {
    const q = G.make(1, seed, null), s = I.story(story, q);
    assert.deepEqual(s.entry.map((b) => b.ids[0]), ['a', 'b1', 'sea.concert.L3.point.moon', 'c']);
    assert.deepEqual(story.entry[2].ids, ['b2'], 'the original is not changed');
  }
});

test('tiers 2 and 3 leave the story alone', () => {
  [2, 3].forEach((tier) => { for (let seed = 1; seed < 40; seed++) assert.equal(I.story(story, G.make(tier, seed, null)), story); });
});

test('the moon-only sentence is the script sentence cut short', () => {
  const lines = V.LINES || V.lines || V;
  const l = lines['sea.concert.L3.point.moon'];
  assert.ok(l, 'the line exists');
  assert.ok(JSON.stringify(l).includes('有小月亮的地方要小小聲，其他的你自己想。'));
});
