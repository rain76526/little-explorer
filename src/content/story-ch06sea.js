/* Chapter 6, the sea concert: 海獺波波 (the sea otter) holds a concert and the child helps (the purple gem). It replaces "my home" as the place of chapter 6
   (the home stays, with the furniture only). The words are the script's, word for word (the same words are in tests/unit/story-ch06sea.test.js, which compares
   them); each numbered line of the script is one page. Every line is a voice line of its own, none is recorded yet (speech synthesis). 波波 tells every level;
   奶油 is the helper who says the one hint line of a level (a wrong answer after three tries; trying things out is never wrong) and the third line of the start.
   A level's 'finish' line is the one said when everything is ready (the green tick); the how-to-play sentences are its 'point'.
   Loading this file makes chapter 6 the sea chapter (stories.takeOver): index.html loads either this or story-ch06.js, never both.
   Classic script: window.LE.storyCh06Sea and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js'), stories: require('./stories.js'), levels: require('./levels-ch06sea.js'), scenes: require('./scenes.js'), sea: require('./voice-lines-ch06sea.js') } : { voiceLines: root.LE.voiceLines, stories: root.LE.stories, levels: root.LE.levelsCh06Sea, scenes: root.LE.scenes, sea: root.LE.voiceLinesCh06Sea };
  var api = factory(deps.voiceLines, deps.stories, deps.levels, deps.scenes, deps.sea);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.storyCh06Sea = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines, stories, levels, scenes, sea) {
  'use strict';

  var P = 'sea.concert.';
  var W = sea.WORDS;   // the script's sentences, one place (voice-lines-ch06sea.js)

  function part(n, name, role, pose, texts) {
    return texts.map(function (t, i) {
      var l = { id: 'npc.otter.c6s0' + n + '.' + name + '.' + (i + 1 < 10 ? '0' : '') + (i + 1), text: t, pose: pose };
      if (role) l.role = role;
      return l;
    });
  }
  function replayOf(entry) { return entry.filter(function (l) { return l.role === 'request' || l.role === 'finish'; }).map(function (l) { return { id: l.id, text: l.text, pose: l.pose }; }); }

  function story(n, id, def) {
    var problem = part(n, 'entry.problem', 'problem', def.pose || 'talk', def.problem);
    if (def.butterAt) problem[def.butterAt.index].speaker = 'butter';   // the start: 奶油's line among 波波's
    var entry = [].concat(problem, part(n, 'entry.request', 'request', 'talk', def.request), part(n, 'entry.point', 'point', 'talk', def.point), part(n, 'entry.finish', 'finish', 'talk', [def.finish]));
    return {
      id: id, levelId: P + 'L' + n, card: null, vars: {}, pages: !!def.pages,
      entry: entry, replay: replayOf(entry),
      complete: part(n, 'complete', 'result', 'happy', def.complete),
      hints: { wrong: { id: 'npc.otter.c6s0' + n + '.hint.wrong', text: def.wrong, pose: 'wonder' } },
      place: []
    };
  }

  var DEF = {
    id: 'ch06', area: 'sea', npcId: 'otter', gemId: 'creative', helper: 'butter',
    stories: [
      story(1, 'sea.stage', { problem: W.start.concat(W.s1.problem), butterAt: { index: 2 }, request: W.s1.request, point: W.s1.point, finish: W.s1.ready, complete: W.s1.complete, wrong: W.s1.wrong, pages: true }),
      story(2, 'sea.shaker', { problem: W.s2.problem, pose: 'wonder', request: W.s2.request, point: W.s2.point, finish: W.s2.ready, complete: W.s2.complete, wrong: W.s2.wrong }),
      story(3, 'sea.song', { problem: W.s3.problem, request: W.s3.request, point: W.s3.point, finish: W.s3.ready, complete: W.s3.complete, wrong: W.s3.wrong, pages: true }),
      story(4, 'sea.concert', { problem: W.s4.problem, request: W.s4.request, point: W.s4.point, finish: W.s4.ready, complete: W.s4.complete, wrong: W.s4.wrong, pages: true })
    ],
    transitions: {
      start: [], problem: [],
      reward: [
        { id: 'npc.otter.ch06.reward.01', text: W.end[0], pose: 'happy' },
        { id: 'npc.otter.ch06.reward.02', text: W.end[1], pose: 'happy' },
        { id: 'npc.otter.ch06.reward.03', text: W.end[2], pose: 'talk' },
        { id: 'npc.otter.ch06.reward.04', text: W.end[3], pose: 'talk', speaker: 'mayor' }
      ],
      end: []
    }
  };

  var built = stories.build(DEF);
  voiceLines.register(built.lines);
  var chapter = stories.register(built.chapter);
  // chapter 6 now plays at the sea (the child's map place 'sea'; the plan keeps its place in the order)
  stories.takeOver({ chapterId: 'ch06', placeId: 'sea', area: 'sea', taskId: 'sea.concert', gemId: 'creative', placeName: '海邊' });
  // the place: 波波 stands in it (pictures are the artists'; a missing one is a plain colour, a missing pose falls back to the map picture)
  if (!scenes.get('sea')) scenes.register(scenes.make('sea', 'sea', 'otter', '海獺波波', 'right', 'place.sea-otter', null, 'npc.logic.pick'));

  // a child who already holds the purple gem (from the home or from the old chapter 6) is not given the gem again: of the end only the first two lines are said, no gem show
  var OWNER_END = Object.freeze([DEF.transitions.reward[0].id, DEF.transitions.reward[1].id]);

  return { DEF: DEF, LINES: built.lines, chapter: chapter, OWNER_END: OWNER_END };
});
