'use strict';
// The picture pipeline: the manifest tool reads sizes from file headers, the manifest on disk matches the folder, every picture is
// inside its weight budget, and glyphs.html(g, artId) draws an <img> that remembers the old drawing (and falls back without a picture).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const T = require('../../tools/build-art-manifest.js');
const G = require('../../src/content/glyphs.js');

const ROOT = path.join(__dirname, '..', '..');
const png = (w, h) => { const b = Buffer.alloc(33); Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b); b.write('IHDR', 12, 'latin1'); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b; };
const webpX = (w, h) => { const b = Buffer.alloc(40); b.write('RIFF', 0, 'latin1'); b.write('WEBP', 8, 'latin1'); b.write('VP8X', 12, 'latin1'); b.writeUIntLE(w - 1, 24, 3); b.writeUIntLE(h - 1, 27, 3); return b; };
const webpL = (w, h) => { const b = Buffer.alloc(40); b.write('RIFF', 0, 'latin1'); b.write('WEBP', 8, 'latin1'); b.write('VP8L', 12, 'latin1'); b[20] = 0x2f; b.writeUInt32LE(((w - 1) & 0x3fff) | (((h - 1) & 0x3fff) << 14), 21); return b; };
const webp8 = (w, h) => { const b = Buffer.alloc(40); b.write('RIFF', 0, 'latin1'); b.write('WEBP', 8, 'latin1'); b.write('VP8 ', 12, 'latin1'); b.writeUInt16LE(w, 26); b.writeUInt16LE(h, 28); return b; };
const jpg = (w, h) => { const b = Buffer.alloc(30); b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff; b[3] = 0xe0; b.writeUInt16BE(6, 4); b[10] = 0xff; b[11] = 0xc0; b.writeUInt16BE(11, 12); b[14] = 8; b.writeUInt16BE(h, 15); b.writeUInt16BE(w, 17); return b; };

test('sizeOf reads PNG, WebP (three kinds) and JPEG headers; garbage gives null', () => {
  assert.deepEqual(T.sizeOf(png(512, 384)), { w: 512, h: 384 });
  assert.deepEqual(T.sizeOf(webpX(1536, 1024)), { w: 1536, h: 1024 });
  assert.deepEqual(T.sizeOf(webpL(300, 200)), { w: 300, h: 200 });
  assert.deepEqual(T.sizeOf(webp8(640, 480)), { w: 640, h: 480 });
  assert.deepEqual(T.sizeOf(jpg(800, 600)), { w: 800, h: 600 });
  assert.equal(T.sizeOf(Buffer.from('not a picture at all, just text padding padding')), null);
});

test('scan: id is the file name without extension; sizes and bytes recorded; duplicate ids and unreadable files are reported', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'art-'));
  try {
    fs.mkdirSync(path.join(d, 'assets', 'art', 'cards'), { recursive: true });
    fs.writeFileSync(path.join(d, 'assets', 'art', 'cards', 'card.fruit.apple.png'), png(512, 512));
    fs.writeFileSync(path.join(d, 'assets', 'art', 'map-village.webp'), webpX(1536, 1024));
    fs.writeFileSync(path.join(d, 'assets', 'art', 'notes.txt'), 'ignored');
    let r = T.scan(d);
    assert.deepEqual(Object.keys(r.files).sort(), ['card.fruit.apple', 'map-village']);
    assert.deepEqual(r.files['card.fruit.apple'], { file: 'assets/art/cards/card.fruit.apple.png', w: 512, h: 512, bytes: 33 });
    assert.deepEqual(r.problems, []);
    fs.writeFileSync(path.join(d, 'assets', 'art', 'map-village.png'), png(10, 10));
    assert.equal(T.scan(d).problems.length, 1);
    fs.writeFileSync(path.join(d, 'assets', 'art', 'broken.png'), Buffer.from('xx'));
    assert.equal(T.scan(d).problems.length, 2);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('the manifest on disk is what the folder says (run tools/build-art-manifest.js after adding a picture)', () => {
  const now = T.scan(ROOT);
  assert.deepEqual(now.problems, []);
  const onDisk = fs.readFileSync(path.join(ROOT, 'assets', 'art', 'manifest.js'), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(onDisk, T.render(now.files));
});

const BUDGET = { puzzle: 320 * 1024, thumb: 25 * 1024, story: 320 * 1024, card: 160 * 1024, background: 450 * 1024, pattern: 40 * 1024, icon: 30 * 1024, cert: 40 * 1024, favicon: 12 * 1024, avatar: 40 * 1024, furn: 70 * 1024, sprite: 40 * 1024, npc: 160 * 1024, head: 40 * 1024, total: 21 * 1024 * 1024 };
const kind = (id) => /^puzzle\..*\.thumb$/.test(id) ? 'thumb' : /^puzzle\./.test(id) ? 'puzzle' : /^storyboard\./.test(id) ? 'story' : /^card\./.test(id) ? 'card' : /^pattern-/.test(id) ? 'pattern' : /^icon\./.test(id) ? 'icon' : /^cert-/.test(id) ? 'cert' : id === 'favicon' ? 'favicon' : /^place\./.test(id) ? 'avatar' : /^furn\./.test(id) ? 'furn' : /\.head\./.test(id) ? 'head' : /^hero\./.test(id) ? 'sprite' : /^npc\.[a-z]+\.(talk|happy|puzzled)$/.test(id) ? 'npc' : /\.head\./.test(id) ? 'head' : 'background';
test('every picture is inside its weight budget, and all together under 21 MB; size is the size the page will be given', () => {
  const f = T.scan(ROOT).files; let total = 0; const over = [];
  // The story frames (storyboard.*, one picture per scene and per screen direction) are loaded one at a time, only the direction the
  // screen is in, so they are counted on their own: each one under 320 KB, 1536x1024 or 1024x1536, and all of them under 12 MB.
  // The puzzle pictures (puzzle.<id>, 1200x900, 4:3) are loaded one at a time too, when the child has chosen one (the list and the piece counts use the
  // 300x225 thumbnails, puzzle.<id>.thumb, under 25 KB each, which count in the total): each big one under 320 KB, all of them under 3 MB.
  let storyTotal = 0, puzzleTotal = 0;
  Object.keys(f).forEach((id) => { if (kind(id) === 'story') storyTotal += f[id].bytes; else if (kind(id) === 'puzzle') puzzleTotal += f[id].bytes; else total += f[id].bytes; if (f[id].bytes > BUDGET[kind(id)]) over.push(id + ' ' + f[id].bytes); });
  assert.deepEqual(over, []);
  assert.ok(total <= BUDGET.total, 'total ' + total);
  assert.ok(storyTotal <= 12 * 1024 * 1024, 'story total ' + storyTotal);
  assert.ok(puzzleTotal <= 3 * 1024 * 1024, 'puzzle total ' + puzzleTotal);
  Object.keys(f).filter((id) => kind(id) === 'puzzle').forEach((id) => assert.ok(f[id].w === 1200 && f[id].h === 900, id + ' is not 1200x900'));
  Object.keys(f).filter((id) => kind(id) === 'thumb').forEach((id) => assert.ok(f[id].w === 300 && f[id].h === 225, id + ' is not 300x225'));
  Object.keys(f).filter((id) => kind(id) === 'story').forEach((id) => assert.ok((f[id].w === 1536 && f[id].h === 1024) || (f[id].w === 1024 && f[id].h === 1536), id + ' is not 1536x1024 or 1024x1536'));
  Object.keys(f).filter((id) => kind(id) === 'card').forEach((id) => assert.ok(f[id].w <= 512 && f[id].h <= 512, id + ' is larger than 512 px'));
  Object.keys(f).filter((id) => kind(id) === 'icon').forEach((id) => assert.ok(f[id].w <= 256 && f[id].h <= 256, id + ' is larger than 256 px'));
  Object.keys(f).filter((id) => kind(id) === 'cert').forEach((id) => assert.ok(f[id].w <= 256 && f[id].h <= 256, id + ' is larger than 256 px'));
  Object.keys(f).filter((id) => kind(id) === 'avatar').forEach((id) => assert.ok(f[id].w <= 256 && f[id].h <= 256, id + ' is larger than 256 px'));
  Object.keys(f).filter((id) => kind(id) === 'npc').forEach((id) => assert.ok(f[id].w <= 600 && f[id].h <= 800, id + ' is larger than 600 x 800 px'));
  Object.keys(f).filter((id) => kind(id) === 'head').forEach((id) => assert.ok(f[id].w <= 256 && f[id].h <= 256, id + ' is larger than 256 px'));
  Object.keys(f).filter((id) => kind(id) === 'furn').forEach((id) => assert.ok(f[id].w <= 512 && f[id].h <= 512, id + ' is larger than 512 px'));
  // the hero: the first set keeps hero.<frame>; the boy and the four outfits are hero.<set>.<frame>; six frames each, one canvas per set,
  // all 256 px high (so one CSS height fits every set and the feet, at the bottom edge of the canvas, are on one line in all of them)
  const FR = ['cheer', 'stand', 'walk-1', 'walk-2', 'walk-3', 'walk-4'];
  const SETS = ['boy', 'prince-a', 'prince-b', 'princess-a', 'princess-b'];
  const hero = Object.keys(f).filter((id) => kind(id) === 'sprite');
  assert.deepEqual(hero.sort(), FR.map((x) => 'hero.' + x).concat([].concat(...SETS.map((s) => FR.map((x) => 'hero.' + s + '.' + x)))).sort());
  const heroSets = { girl: FR.map((x) => 'hero.' + x) };
  SETS.forEach((s) => { heroSets[s] = FR.map((x) => 'hero.' + s + '.' + x); });
  Object.keys(heroSets).forEach((s) => heroSets[s].forEach((id) => {
    const stand = f[heroSets[s].find((x) => /stand$/.test(x))];
    assert.ok(f[id].w === stand.w && f[id].h === stand.h, id + ' is not the size of the other frames of its set (frames must share one canvas)');
    assert.equal(f[id].h, 256, id + ' is not 256 px high');
  }));
  assert.deepEqual(Object.keys(f).filter((id) => kind(id) === 'avatar').sort(), ['place.cloud-house', 'place.forest-fox', 'place.fruit-rabbit', 'place.games-bulldog', 'place.home-house', 'place.sea-otter', 'place.story-bear']);
  assert.ok(f.favicon && f.favicon.w === 64 && f.favicon.h === 64, 'favicon 64 px');
});

test('glyphs.html(g, artId): no picture known -> the old drawing; known -> <img> with size and the old drawing kept; escaped', () => {
  const had = globalThis.LE;
  try {
    globalThis.LE = { art: { files: { 'card.fruit.apple': { file: 'assets/art/cards/card.fruit.apple.webp', w: 512, h: 512, bytes: 9 } } } };
    assert.equal(G.html('🍎'), '🍎');
    assert.equal(G.html('🍎', 'card.nope'), '🍎');
    assert.equal(G.html('🍎', 7), '🍎', 'an index from list.map is not a picture id');
    assert.deepEqual(['🍎', '🍌'].map(G.html), ['🍎', '🍌']);
    const h = G.html('svg:star-full', 'card.fruit.apple');
    assert.match(h, /^<img class="art" src="assets\/art\/cards\/card\.fruit\.apple\.webp" width="512" height="512" alt="" aria-hidden="true"/);
    assert.match(h, /data-fb="&lt;svg /);
    assert.ok(!/<svg/.test(h), 'the drawing is only inside an escaped attribute');
    assert.equal(G.html(undefined, 'card.fruit.apple'), '<img class="art" src="assets/art/cards/card.fruit.apple.webp" width="512" height="512" alt="" aria-hidden="true" decoding="async" draggable="false" data-art="card.fruit.apple" data-fb="">');
    assert.equal(G.preload(['card.fruit.apple', 'card.nope']), typeof Image === 'undefined' ? 0 : 1);
    globalThis.LE = {};
    assert.equal(G.html('🍎', 'card.fruit.apple'), '🍎', 'no manifest loaded at all');
  } finally { if (had === undefined) delete globalThis.LE; else globalThis.LE = had; }
});
