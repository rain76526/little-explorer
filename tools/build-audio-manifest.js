#!/usr/bin/env node
/* Lists the recordings of the symbol practice and writes <folder>/manifest.js:  LE.audioManifest.<name> = { files: [ 'zy-b.mp3', ... ] }.
   The page offers a group only when every file of its symbols is on this list (src/minigame/symbols/engine.js), so a folder with no recordings
   gives an empty list and the child sees no entry at all.
     node tools/build-audio-manifest.js           write the lists
     node tools/build-audio-manifest.js --check   exit 1 if a list on disk is not what its folder says
   Reads only the folder; no dependencies. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const LISTS = [
  { name: 'zhuyin', dir: 'assets/audio/zh-TW/zhuyin', file: /^zy-[a-z]{1,3}(-word)?\.mp3$/ },
  { name: 'english', dir: 'assets/audio/zh-TW/english', file: /^en-[a-z](-word)?\.mp3$/ }
];

function textOf(name, files) {
  return '/* The recordings of the ' + name + ' practice (made by tools/build-audio-manifest.js: do not edit by hand). */\n' +
    'window.LE = window.LE || {}; window.LE.audioManifest = window.LE.audioManifest || {};\n' +
    'window.LE.audioManifest.' + name + ' = ' + JSON.stringify({ files: files }) + ';\n';
}
function scan(list) {
  const dir = path.join(ROOT, list.dir);
  return (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter((f) => list.file.test(f)).sort();
}
function run(check) {
  let bad = 0;
  LISTS.forEach((l) => {
    const want = textOf(l.name, scan(l)), target = path.join(ROOT, l.dir, 'manifest.js');
    const have = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : null;
    if (check) { if (have === null || have.replace(/\r\n/g, '\n') !== want) { bad++; console.log('out of date: ' + l.dir + '/manifest.js'); } }
    else { fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, want); console.log(l.name + ': ' + scan(l).length + ' files'); }
  });
  return bad;
}
if (require.main === module) process.exit(run(process.argv.includes('--check')) ? 1 : 0);
module.exports = { textOf, scan, LISTS };
