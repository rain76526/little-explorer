'use strict';
// A pretend set of recordings for the browser checks of the zhuyin book: the list of files and a short silent mp3 for each, served by the browser
// context itself. Nothing of this is in the folders the page is served from, so no test sound can reach the public game.
const ZH = require('../../src/minigame/symbols/content-zhuyin.js');
const EN = require('../../src/minigame/symbols/content-english.js');
const E = require('../../src/minigame/symbols/engine.js');
const BOOKS = { zhuyin: ZH, english: EN };   // opts.book: 'zhuyin' (the default) or 'english'

// ten silent frames of MPEG-1 layer 3 (128 kbit/s, 44.1 kHz, 417 bytes each): about a quarter of a second
const SILENT = Buffer.concat(Array.from({ length: 10 }, () => Buffer.concat([Buffer.from([0xff, 0xfb, 0x90, 0x64]), Buffer.alloc(413)])));
const engines = { zhuyin: E.create(ZH), english: E.create(EN) };

// groups: the indexes of the groups that have their recordings; skip: file names left out (a missing recording)
function fileList(groups, skip, book) {
  const eng = engines[book || 'zhuyin'], out = [];
  (groups || []).forEach((g) => eng.groupIds(g).forEach((id) => eng.files(id).forEach((f) => { if (!(skip || []).includes(f)) out.push(f); })));
  return out.sort();
}
async function install(context, groups, opts) {
  opts = opts || {};
  const book = opts.book || 'zhuyin', Z = BOOKS[book], prefix = Z.prefix, files = fileList(groups, opts.skip, book);
  const text = 'window.LE = window.LE || {}; window.LE.audioManifest = window.LE.audioManifest || {}; window.LE.audioManifest.' + book + ' = ' + JSON.stringify({ files: files }) + ';';
  const asked = [];
  // pictures: the ids (card.zy.<id>) the art list is told about, each shown with an existing card picture (the artists' own are not in yet)
  // opts.art: symbol ids whose picture is shown as an apple when the art list does not have it yet; opts.noArt: no picture of any symbol at all
  if (opts.art || opts.noArt) {
    await context.route('**/assets/art/manifest.js', async (r) => {
      const res = await r.fetch(); const body = await res.text();
      const ids = Z.symbols.filter((s) => opts.noArt || opts.art.includes(s.id)).map((s) => s.art);
      const add = opts.noArt ? ids.map((id) => 'delete window.LE.art.files[' + JSON.stringify(id) + '];').join('\n')
        : ids.filter((id) => !body.includes('"' + id + '"')).map((id) => 'window.LE.art.files[' + JSON.stringify(id) + '] = { file: "assets/art/cards/card.fruit.apple.webp", w: 512, h: 512, bytes: 1000 };').join('\n');
      r.fulfill({ response: res, body: body + '\n' + add + '\n' });
    });
  }
  await context.route('**/assets/audio/zh-TW/' + book + '/manifest.js', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: text }));
  await context.route('**/assets/audio/zh-TW/' + book + '/' + prefix + '-*.mp3', (r) => {
    const f = decodeURIComponent(r.request().url().split('/').pop());
    asked.push(f);
    if ((opts.broken || []).includes(f)) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, contentType: 'audio/mpeg', body: SILENT });
  });
  return { files: files, asked: asked };
}
module.exports = { install, fileList, SILENT, BOOKS };
