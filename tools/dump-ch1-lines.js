'use strict';
// Writes docs/CH1-VARIANT-LINES.md: every sentence of chapter 1's changing questions (id, text, where it is said: level, tier, part).
// node tools/dump-ch1-lines.js
const fs = require('fs'), path = require('path');
const gen = require('../src/content/ch1-gen.js');
const cat = gen.catalog();
const seen = {};   // id -> { text, where:Set }
for (const n of [1, 2, 3, 4]) for (const tier of [1, 2, 3]) for (let s = 1; s <= 600; s++) {
  const q = gen.gen(n, tier, s * 7919, null);
  Object.keys(q.voice.hintsBy).forEach((k) => { const id = q.voice.hintsBy[k]; if (!cat[id]) return; const e = seen[id] || (seen[id] = { text: cat[id], where: new Set() }); e.where.add('第' + n + '關 級' + tier + ' 答錯提示-' + k); });   // (the helper's line for a wrong answer, by what went wrong)
  Object.keys(q.say).forEach((part) => q.say[part].forEach((l) => { const e = seen[l.id] || (seen[l.id] = { text: l.text, where: new Set() }); e.where.add('第' + n + '關 級' + tier + ' ' + part); }));
}
const ids = Object.keys(seen).sort();
const out = ['# 第一章隨機出題：台詞清單', '', '由 `node tools/dump-ch1-lines.js` 產生。每句一個固定 id，供日後配音；目前走機器語音。{villagerName} 會換成村民名字。', '', '共 ' + ids.length + ' 句。', '', '| id | 句子 | 出現在 |', '|---|---|---|'];
ids.forEach((id) => out.push('| ' + id + ' | ' + seen[id].text + ' | ' + [...seen[id].where].sort().join('、') + ' |'));
fs.writeFileSync(path.join(__dirname, '..', 'docs', 'CH1-VARIANT-LINES.md'), out.join('\n') + '\n');
console.log(ids.length + ' sentences');
