'use strict';
// For the browser checks of the finale, which is not on the map yet: the save of a child who has finished chapters 1 to 6 (the finale is next), and the
// route that adds the finale's script tags to index.html (the place is then opened by name: showArea('cloudhouse')). Drop this when the finale goes live.
const seed = require('./seed-all.js');
const tasks = require('../../src/domain/tasks.js');
const D = '2026-12-20T00:00:00.000Z';
function save() {
  const v = JSON.parse(seed.SAVE);
  [1, 2, 3, 4].forEach((n) => { v.levels['math.count.fruit.L' + n] = { bestStars: 3, coinsEarned: 1 }; v.levels['home.make-together.L' + n] = { bestStars: 3, coinsEarned: 1 }; });
  tasks.levelIdsOf('story.cause-effect.grow-plant').forEach((id) => { v.levels[id] = { bestStars: 3, coinsEarned: 1 }; });
  v.certificates.push({ taskId: 'story.cause-effect.grow-plant', date: D });
  v.gems.math = v.gems.math || { date: D, source: 'task:math.count.fruit' }; v.gems.creative = { date: D, source: 'home' };
  v.story.chapters.ch01 = { ceremonyDone: D, mainlineCeremonyDone: D }; v.story.chapters.ch06 = { ceremonyDone: null, mainlineCeremonyDone: D };
  return JSON.stringify(v);
}
function wire(html) {
  const at = (needle, add, before) => { const tag = '<script src="' + needle + '"></script>'; const i = html.indexOf(tag); if (i < 0) throw new Error('no ' + needle); const k = before ? i : i + tag.length; html = html.slice(0, k) + add + html.slice(k); };
  if (html.indexOf('story-finale.js') !== -1) return html;
  at('src/content/levels.js', '<script src="src/content/voice-lines-finale.js"></script><script src="src/content/levels-finale.js"></script>', true);
  at('src/content/levels.js', '<script src="src/content/story-finale.js"></script>', false);
  at('src/ui/gems-ui.js', '<script src="src/ui/fx-layer.js"></script><script src="src/ui/finale-fx.js"></script><script src="src/ui/finale-core.js"></script><script src="src/ui/finale-layout.js"></script><script src="src/ui/finale-ui.js"></script><script src="src/ui/finale-levels.js"></script>', false);
  return html;
}
async function route(page) { await page.route(/\/index\.html(\?.*)?$/, async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: wire(await res.text()) }); }); }
module.exports = { save, wire, route };
