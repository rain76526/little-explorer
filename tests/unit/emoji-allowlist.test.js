'use strict';
// No emoji may reach the screen unless it is on the list of old, widely drawn ones (src/content/emoji-allowlist.js), and
// every "svg:" picture named in the content must exist. Newer emoji show as an empty box on older devices.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const A = require('../../src/content/emoji-allowlist.js');
const G = require('../../src/content/glyphs.js');

const ROOT = path.join(__dirname, '..', '..');
function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? files(p) : /\.js$/.test(d.name) ? [p] : [];
  });
}
const SOURCES = files(path.join(ROOT, 'src')).concat(path.join(ROOT, 'index.html'));
const seg = new Intl.Segmenter('en', { granularity: 'grapheme' });
function pictures(text) {
  const out = [];
  for (const s of seg.segment(text)) if (/\p{Extended_Pictographic}|⃣/u.test(s.segment)) out.push(s.segment);
  return out;
}

test('every emoji in the source is on the allow list', () => {
  const bad = [];
  SOURCES.forEach((f) => {
    if (f.endsWith('emoji-allowlist.js')) return;
    pictures(fs.readFileSync(f, 'utf8')).forEach((g) => { if (!A.has(g)) bad.push(path.relative(ROOT, f) + ': ' + g + ' U+' + [...g].map((c) => c.codePointAt(0).toString(16)).join('+')); });
  });
  assert.deepEqual(bad, []);
});

test('the allow list holds only old emoji (Emoji version at most ' + A.MAX_EMOJI_VERSION + ')', () => {
  A.list.forEach((e) => assert.ok(e[1] <= A.MAX_EMOJI_VERSION, e[0] + ' is Emoji ' + e[1]));
  assert.equal(new Set(A.list.map((e) => A.strip(e[0]))).size, A.list.length, 'no duplicates');
});

test('the usual newer emoji are refused', () => {
  ['🪨', '🪑', '🪙', '🫂', '🩹', '🟫', '🟥', '🟦', '🟨', '🟡', '🟢', '🧺', '🧼', '🧻', '🧸', '🧑‍🏫'].forEach((g) => assert.equal(A.has(g), false, g));
});

test('every "svg:" picture named anywhere exists, and none carries script', () => {
  const named = new Set();
  SOURCES.forEach((f) => { (fs.readFileSync(f, 'utf8').match(/svg:[a-z0-9-]+/g) || []).forEach((t) => named.add(t)); });
  named.delete('svg:');
  [...named].filter((t) => !/^svg:(glyph|\s)/.test(t)).forEach((t) => { if (t !== 'svg:gsvg') assert.ok(G.has(t.slice(4)), t + ' is not drawn in glyphs.js'); });
  G.names().forEach((n) => { const h = G.html('svg:' + n); assert.ok(h.startsWith('<svg') && !/script|on\w+=/i.test(h), n); });
});

test('glyphs.html escapes plain text and drops an unknown token', () => {
  assert.equal(G.html('<b>'), '&lt;b&gt;');
  assert.equal(G.html('svg:nope'), '');
  assert.equal(G.html(undefined), '');
  assert.equal(G.html('🍎'), '🍎');
});
