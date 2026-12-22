#!/usr/bin/env node
/* Lists every picture under assets/art and writes assets/art/manifest.js:  LE.art.files = { <id>: { file, w, h, bytes } }.
   id = the file name without its extension (card.fruit.apple, map-village, wall.wood, pattern-01). The page uses the list to
   know which pictures exist and how big they are (so the <img> has its size before it loads); the tests use it to catch a
   missing, wrong-sized or too heavy file.
     node tools/build-art-manifest.js           write the manifest
     node tools/build-art-manifest.js --check   exit 1 if the manifest on disk is not what the folder says
   Reads only; no dependencies. PNG, WebP (VP8, VP8L, VP8X) and JPEG sizes are read from the file headers. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const EXT = /\.(png|webp|jpe?g)$/i;

function sizeOf(buf) {
  if (buf.length > 24 && buf.toString('latin1', 1, 4) === 'PNG') return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  if (buf.length > 30 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') {
    const k = buf.toString('latin1', 12, 16);
    if (k === 'VP8X') return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3) };
    if (k === 'VP8L') { const b = buf.readUInt32LE(21); return { w: 1 + (b & 0x3fff), h: 1 + ((b >> 14) & 0x3fff) }; }
    if (k === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
  }
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  return null;
}

function files(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? files(p) : EXT.test(d.name) ? [p] : [];
  }).sort();
}

// root: the repository folder; dir: the folder to scan (default assets/art). Returns { files, problems }.
function scan(root, dir) {
  const base = dir || path.join(root, 'assets', 'art');
  const out = {}, problems = [];
  files(base).forEach((p) => {
    const id = path.basename(p).replace(EXT, '');
    const buf = fs.readFileSync(p), sz = sizeOf(buf);
    const rel = path.relative(root, p).split(path.sep).join('/');
    if (!sz) { problems.push('cannot read the size of ' + rel); return; }
    if (out[id]) { problems.push('two files share the id ' + id + ': ' + out[id].file + ' and ' + rel); return; }
    out[id] = { file: rel, w: sz.w, h: sz.h, bytes: buf.length };
  });
  return { files: out, problems };
}

function render(fl) {
  const ids = Object.keys(fl).sort();
  const body = ids.map((id) => '    ' + JSON.stringify(id) + ': ' + JSON.stringify(fl[id])).join(',\n');
  return '/* Written by tools/build-art-manifest.js. Do not edit by hand. */\n(function (root) {\n  root.LE = root.LE || {};\n  root.LE.art = { files: {\n' + body + (ids.length ? '\n' : '') + '  } };\n  if (typeof module === \'object\' && module.exports) module.exports = root.LE.art;\n})(typeof globalThis !== \'undefined\' ? globalThis : this);\n';
}

module.exports = { sizeOf, scan, render };

if (require.main === module) {
  const root = path.resolve(__dirname, '..'), target = path.join(root, 'assets', 'art', 'manifest.js');
  const r = scan(root);
  if (r.problems.length) { console.error(r.problems.join('\n')); process.exit(1); }
  const text = render(r.files);
  if (process.argv.includes('--check')) {
    const now = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
    if (now.replace(/\r\n/g, '\n') !== text) { console.error('assets/art/manifest.js is out of date: run node tools/build-art-manifest.js'); process.exit(1); }
    console.log('manifest ok: ' + Object.keys(r.files).length + ' pictures');
  } else {
    fs.writeFileSync(target, text);
    console.log('wrote ' + path.relative(root, target) + ': ' + Object.keys(r.files).length + ' pictures');
  }
}
