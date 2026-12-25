'use strict';
// The six mainline tasks of chapters 2 to the finale (their ids, areas and titles are fixed by the plan), registered on top of
// src/domain/tasks.js when that file does not know them yet. Once tasks.js has them this does nothing.
// Used by the save / gem / reward tests so they can run before and after the task table gets the new tasks.
const tasks = require('../../src/domain/tasks.js');

const NEW = [
  ['story.forest.return-home', 'forest', '森林：接回回家的路'],
  ['story.storyhouse.complete-stories', 'storyhouse', '故事屋：把故事說完整'],
  ['story.garden.help-friends', 'garden', '花園：幫助朋友'],
  ['story.farm.care-life', 'farm', '農場：照顧小生命'],
  ['home.make-together', 'home', '我的家：一起把家做好'],
  ['cloudhouse.restore-star', 'cloudhouse', '雲屋：喚回星光']
];

function install() {
  if (tasks.isKnownTaskId('story.forest.return-home')) return tasks;
  const real = { getDefinition: tasks.getDefinition, isKnownTaskId: tasks.isKnownTaskId, getLevel: tasks.getLevel, isKnownLevelId: tasks.isKnownLevelId, levelIdsOf: tasks.levelIdsOf, byArea: tasks.byArea, DEFINITIONS: tasks.DEFINITIONS, AREAS: tasks.AREAS };
  const defs = NEW.map(([id, area, title]) => Object.freeze({ id, area, title }));
  const byId = {}; defs.forEach((d) => { byId[d.id] = d; });
  const RE = /^(.+)\.L([1-4])$/;
  tasks.AREAS = Object.freeze(real.AREAS.concat(['forest', 'storyhouse', 'garden', 'farm', 'home', 'cloudhouse']));
  tasks.DEFINITIONS = Object.freeze(real.DEFINITIONS.concat(defs));
  tasks.getDefinition = (id) => (typeof id === 'string' && byId[id]) || real.getDefinition(id);
  tasks.isKnownTaskId = (id) => tasks.getDefinition(id) !== null;
  tasks.getLevel = (id) => {
    const m = typeof id === 'string' ? RE.exec(id) : null;
    if (m && byId[m[1]]) return Object.freeze({ id, taskId: m[1], area: byId[m[1]].area, order: Number(m[2]) });
    return real.getLevel(id);
  };
  tasks.isKnownLevelId = (id) => tasks.getLevel(id) !== null;
  tasks.levelIdsOf = (t) => (byId[t] ? [1, 2, 3, 4].map((n) => t + '.L' + n) : real.levelIdsOf(t));
  tasks.byArea = (a) => tasks.DEFINITIONS.filter((d) => d.area === a);
  return tasks;
}
module.exports = { install, NEW_TASK_IDS: NEW.map((n) => n[0]), NEW };
