/* Pictures that must look the same on every device. Plain emoji depend on the device font: newer ones (Unicode 12 and
   up, some of 11) show as an empty box on older Windows 10, iOS and Android. A glyph in the content files is either an
   ordinary emoji (it must be on the list in emoji-allowlist.js) or a token "svg:<name>" that is drawn here, inline,
   with no font and no file to load. LE.glyphs.html(g) turns either kind into markup for innerHTML. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.glyphs = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function svg(body) {
    return '<svg class="gsvg" viewBox="0 0 48 48" width="1em" height="1em" aria-hidden="true" focusable="false">' + body + '</svg>';
  }
  function dot(fill, shade) {
    return svg('<circle cx="24" cy="24" r="19" fill="' + fill + '" stroke="' + shade + '" stroke-width="3"/><circle cx="17" cy="17" r="5" fill="#fff" opacity=".45"/>');
  }
  function chair(fill, shade) {
    return svg('<rect x="12" y="5" width="6" height="26" rx="2" fill="' + shade + '"/><rect x="12" y="5" width="22" height="6" rx="2" fill="' + shade + '"/>' +
      '<rect x="10" y="26" width="30" height="8" rx="3" fill="' + fill + '" stroke="' + shade + '" stroke-width="2"/>' +
      '<rect x="12" y="34" width="5" height="10" fill="' + shade + '"/><rect x="33" y="34" width="5" height="10" fill="' + shade + '"/>');
  }
  var DROP = '<path d="M36 22 C36 22 30 30 30 34 A6 6 0 0 0 42 34 C42 30 36 22 36 22 Z" fill="#4aa8ee" stroke="#2f7fc4" stroke-width="1.5"/>';
  var STONE = '<path d="M7 34 L11 17 L22 9 L36 12 L42 25 L38 38 L18 41 Z" fill="#a8a8a8" stroke="#6f6f6f" stroke-width="3" stroke-linejoin="round"/><path d="M14 20 L22 14 L30 17" fill="none" stroke="#cfcfcf" stroke-width="3" stroke-linecap="round"/>';


  // --- feedback pictures (placeholders; art will replace the drawing, the ids stay) ---
  var STAR = '<path d="M24 3 L30 18 L46 18 L33 28 L38 44 L24 34 L10 44 L15 28 L2 18 L18 18 Z" stroke-width="3" stroke-linejoin="round" ';
  var QUESTION = '<path d="M17 18 A7 7 0 1 1 27 24 C25 25.500 24 26.500 24 29" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="37" r="2.800" fill="#fff"/>';
  function face(mouth, brows) {
    return svg('<circle cx="24" cy="24" r="20" fill="#ffe3b0" stroke="#c98a4b" stroke-width="3"/><circle cx="17" cy="21" r="2.500" fill="#4a3320"/><circle cx="31" cy="21" r="2.500" fill="#4a3320"/>' + brows + mouth);
  }

  // --- the six wisdom gems (placeholders until assets/art/icons/icon.gem-*.webp exist; the ids stay) ---
  // Six different shapes as well as six colours (the colour is never the only sign); the "-empty" twin is the grey outline.
  var GEM_SHAPES = {
    math: function (f, st) { return '<path d="M24 4 L42 18 L35 42 H13 L6 18 Z" fill="' + f + '" stroke="' + st + '" stroke-width="3" stroke-linejoin="round"/><path d="M6 18 H42 M24 4 L17 18 L24 42 L31 18 Z" fill="none" stroke="' + st + '" stroke-width="1.500" opacity=".5"/>'; },
    cognition: function (f, st) { return '<rect x="8" y="8" width="32" height="32" rx="6" fill="' + f + '" stroke="' + st + '" stroke-width="3"/><rect x="15" y="15" width="18" height="18" rx="3" fill="none" stroke="' + st + '" stroke-width="1.500" opacity=".5"/>'; },
    language: function (f, st) { return '<path d="M24 4 C24 4 8 22 8 31 A16 16 0 0 0 40 31 C40 22 24 4 24 4 Z" fill="' + f + '" stroke="' + st + '" stroke-width="3" stroke-linejoin="round"/><ellipse cx="18" cy="30" rx="3" ry="5" fill="#fff" opacity=".45"/>'; },
    social: function (f, st) { return '<path d="M24 42 C6 28 4 18 10 12 C16 6 22 10 24 15 C26 10 32 6 38 12 C44 18 42 28 24 42 Z" fill="' + f + '" stroke="' + st + '" stroke-width="3" stroke-linejoin="round"/>'; },
    nature: function (f, st) { return '<path d="M8 40 C6 18 20 6 42 6 C42 28 30 42 8 40 Z" fill="' + f + '" stroke="' + st + '" stroke-width="3" stroke-linejoin="round"/><path d="M8 40 C18 28 26 20 36 12" fill="none" stroke="' + st + '" stroke-width="2" stroke-linecap="round" opacity=".6"/>'; },
    creative: function (f, st) { return '<path d="M24 3 L30 18 L46 18 L33 28 L38 44 L24 34 L10 44 L15 28 L2 18 L18 18 Z" fill="' + f + '" stroke="' + st + '" stroke-width="3" stroke-linejoin="round"/>'; }
  };
  var GEM_COLORS = { math: ['#ef4b4b', '#b02f2f'], cognition: ['#4b8def', '#2f5fb0'], language: ['#f5cf3b', '#b08f1c'], social: ['#f07ab0', '#b03f7c'], nature: ['#4cc26b', '#2d8a47'], creative: ['#a56bf0', '#6f3fb0'] };

  var SVG = {
    'stone': svg(STONE),
    'stone-wet': svg('<g transform="translate(-4 4) scale(.85)">' + STONE + '</g>' + DROP),
    'wet-soil': svg('<rect x="5" y="12" width="38" height="30" rx="6" fill="#6b4226" stroke="#4a2c17" stroke-width="3"/><circle cx="15" cy="24" r="3" fill="#8d6040"/><circle cx="28" cy="34" r="3" fill="#8d6040"/>' + DROP),
    'soap': svg('<rect x="5" y="16" width="38" height="22" rx="9" fill="#7cc4f2" stroke="#3b8fc9" stroke-width="3"/><circle cx="14" cy="9" r="5" fill="#fff" stroke="#9fd2f2" stroke-width="2"/><circle cx="26" cy="6" r="3" fill="#fff" stroke="#9fd2f2" stroke-width="2"/><circle cx="36" cy="10" r="4" fill="#fff" stroke="#9fd2f2" stroke-width="2"/>'),
    'towel': svg('<rect x="6" y="8" width="36" height="32" rx="4" fill="#f4f4f4" stroke="#9aa5b1" stroke-width="3"/><rect x="6" y="14" width="36" height="5" fill="#f08aa6"/><rect x="6" y="28" width="36" height="5" fill="#f08aa6"/>'),
    'basket': svg('<path d="M10 20 C10 4 38 4 38 20" fill="none" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round"/><path d="M5 20 H43 L38 42 H10 Z" fill="#d9a05b" stroke="#8a5a2b" stroke-width="3" stroke-linejoin="round"/><path d="M9 28 H39 M11 35 H37" stroke="#8a5a2b" stroke-width="2.5"/>'),
    'table-wood': svg('<rect x="4" y="12" width="40" height="9" rx="3" fill="#b9814a" stroke="#7a4f26" stroke-width="3"/><rect x="9" y="21" width="6" height="21" fill="#7a4f26"/><rect x="33" y="21" width="6" height="21" fill="#7a4f26"/>'),
    'chair': chair('#d9a05b', '#8a5a2b'),
    'chair-red': chair('#ef5b5b', '#b02f2f'),
    'chair-blue': chair('#5b9cef', '#2f63b0'),
    'chair-yellow': chair('#f2cf4b', '#b08f1c'),
    'dot-red': dot('#ef4b4b', '#b02f2f'),
    'dot-blue': dot('#4b8def', '#2f5fb0'),
    'dot-yellow': dot('#f5cf3b', '#b08f1c'),
    'dot-green': dot('#4cc26b', '#2d8a47'),
    // --- mini-games (placeholders; art will replace the drawing, the ids stay) ---
    'game-house': svg('<path d="M6 24 L24 8 L42 24 Z" fill="#e0533a" stroke="#8a3a28" stroke-width="3" stroke-linejoin="round"/><rect x="10" y="24" width="28" height="18" rx="2" fill="#fff5dc" stroke="#a1ad7b" stroke-width="3"/><circle cx="24" cy="33" r="6" fill="#4aa8ee" stroke="#2f7fc4" stroke-width="2.500"/><path d="M21 33 H27" stroke="#fff" stroke-width="2" stroke-linecap="round"/>'),
    'game-water': svg('<rect x="13" y="12" width="22" height="30" rx="7" fill="#e7f2e1" stroke="#8a6b4a" stroke-width="3"/><rect x="15" y="26" width="18" height="14" rx="5" fill="#4aa8ee"/><rect x="15" y="20" width="18" height="6" fill="#ef4b4b"/><rect x="16" y="5" width="16" height="9" rx="3" fill="#e0533a" stroke="#8a3a28" stroke-width="2.500"/>'),
    'game-puzzle': svg('<path d="M8 14 H20 a4 4 0 1 1 8 0 H40 V26 a4 4 0 1 0 0 8 V42 H8 Z" fill="#9ad27a" stroke="#4c8a3c" stroke-width="3" stroke-linejoin="round"/>'),
    'game-tangram': svg('<path d="M6 6 H42 V42 Z" fill="#f5b82e" stroke="#b07d00" stroke-width="3" stroke-linejoin="round"/><path d="M6 6 L24 24 L6 42 Z" fill="#ef7b4b" stroke="#a04a1f" stroke-width="3" stroke-linejoin="round"/><path d="M24 24 L42 42 H24 Z" fill="#4b8def" stroke="#2f5fb0" stroke-width="3" stroke-linejoin="round"/>'),
    // the buttons that say what they do (the child cannot read): look again (an eye), listen again (an ear), say it again (a round arrow), skip this talk (two arrows and a bar)
    'look-eye': svg('<path d="M3 24 C10 12 17 8 24 8 C31 8 38 12 45 24 C38 36 31 40 24 40 C17 40 10 36 3 24 Z" fill="#fff" stroke="#245d99" stroke-width="3.500" stroke-linejoin="round"/><circle cx="24" cy="24" r="8.500" fill="#3f86d4" stroke="#245d99" stroke-width="2.500"/><circle cx="24" cy="24" r="3.800" fill="#1d3550"/><circle cx="27" cy="21" r="1.800" fill="#fff"/>'),
    'listen-ear': svg('<path d="M15 21 C15 11 22 6 29 6 C37 6 42 12 42 20 C42 28 36 30 34 35 C32 41 28 43 24 42 C20 41 18 38 19 35" fill="#ffd9b0" stroke="#9a5a1f" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 17 C29 13 35 17 33 23 C32 27 27 27 27 32" fill="none" stroke="#9a5a1f" stroke-width="3" stroke-linecap="round"/><path d="M8 17 C4 21 4 27 8 31 M12 20 C10 23 10 25 12 28" fill="none" stroke="#3f86d4" stroke-width="3" stroke-linecap="round"/>'),
    'say-again': svg('<path d="M38 24 a14 14 0 1 1 -5 -11" fill="none" stroke="#2d8a47" stroke-width="5.500" stroke-linecap="round"/><path d="M34 3 V15 H22" fill="none" stroke="#2d8a47" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"/>'),
    'skip-talk': svg('<path d="M7 11 L21 24 L7 37 Z M21 11 L35 24 L21 37 Z" fill="#245d99" stroke="#245d99" stroke-width="2.500" stroke-linejoin="round"/><path d="M41 9 V39" stroke="#245d99" stroke-width="5.500" stroke-linecap="round"/>'),
    'lock': svg('<rect x="10" y="21" width="28" height="22" rx="5" fill="#b9b9b9" stroke="#7d7d7d" stroke-width="3"/><path d="M16 21 V15 a8 8 0 0 1 16 0 V21" fill="none" stroke="#7d7d7d" stroke-width="4"/><circle cx="24" cy="31" r="3" fill="#7d7d7d"/>'),
    'check': svg('<circle cx="24" cy="24" r="20" fill="#4cc26b" stroke="#2d8a47" stroke-width="3"/><path d="M14 25 L21 32 L34 17" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'),
    'tier-1': svg('<circle cx="24" cy="24" r="6" fill="#4cc26b" stroke="#2d8a47" stroke-width="2"/>'),
    'tier-2': svg('<circle cx="14" cy="24" r="6" fill="#f5cf3b" stroke="#b08f1c" stroke-width="2"/><circle cx="34" cy="24" r="6" fill="#f5cf3b" stroke="#b08f1c" stroke-width="2"/>'),
    'tier-3': svg('<circle cx="24" cy="12" r="6" fill="#ef7b4b" stroke="#a04a1f" stroke-width="2"/><circle cx="12" cy="34" r="6" fill="#ef7b4b" stroke="#a04a1f" stroke-width="2"/><circle cx="36" cy="34" r="6" fill="#ef7b4b" stroke="#a04a1f" stroke-width="2"/>'),
    'tier-4': svg('<circle cx="13" cy="13" r="6" fill="#ef4b4b" stroke="#b02f2f" stroke-width="2"/><circle cx="35" cy="13" r="6" fill="#ef4b4b" stroke="#b02f2f" stroke-width="2"/><circle cx="13" cy="35" r="6" fill="#ef4b4b" stroke="#b02f2f" stroke-width="2"/><circle cx="35" cy="35" r="6" fill="#ef4b4b" stroke="#b02f2f" stroke-width="2"/>'),
    'arrow-back': svg('<path d="M30 8 L14 24 L30 40" fill="none" stroke="#245d99" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'),
    'undo': svg('<path d="M14 18 H30 a10 10 0 0 1 0 20 H18" fill="none" stroke="#245d99" stroke-width="5" stroke-linecap="round"/><path d="M20 8 L12 18 L22 26" fill="none" stroke="#245d99" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'),
    'restart': svg('<path d="M38 24 a14 14 0 1 1 -5 -11" fill="none" stroke="#245d99" stroke-width="5" stroke-linecap="round"/><path d="M34 4 V15 H23" fill="none" stroke="#245d99" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'),
    'star-full': svg(STAR + 'fill="#f5b82e" stroke="#c98a00"/>'),
    'star-grey': svg(STAR + 'fill="#dcdcdc" stroke="#b3b3b3"/>'),
    // gem tokens are added below
    'mark-wrong': svg('<circle cx="24" cy="24" r="21" fill="#ee6b2f" stroke="#b9461a" stroke-width="3"/>' + QUESTION),
    'mark-short': svg('<rect x="5" y="5" width="38" height="38" rx="8" fill="#f1efe8" stroke="#ee6b2f" stroke-width="3" stroke-dasharray="6 4"/><path d="M17 18 A7 7 0 1 1 27 24 C25 25.500 24 26.500 24 29" fill="none" stroke="#ee6b2f" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="37" r="2.800" fill="#ee6b2f"/>'),
    'char-confused': face('<path d="M17 33 Q20 29 24 33 Q28 37 31 33" fill="none" stroke="#4a3320" stroke-width="3" stroke-linecap="round"/>', '<path d="M12 14 Q17 9 21 13 M27 16 L36 16" fill="none" stroke="#4a3320" stroke-width="3" stroke-linecap="round"/>'),
    'char-happy': face('<path d="M16 29 Q24 38 32 29" fill="#fff" stroke="#4a3320" stroke-width="3" stroke-linecap="round"/>', '<path d="M12 15 Q17 12 21 15 M27 15 Q31 12 36 15" fill="none" stroke="#4a3320" stroke-width="3" stroke-linecap="round"/>'),
    'char-comfort': face('<path d="M18 32 Q24 36 30 32" fill="none" stroke="#4a3320" stroke-width="3" stroke-linecap="round"/>', '<path d="M12 17 Q17 13 21 14 M36 17 Q31 13 27 14" fill="none" stroke="#4a3320" stroke-width="3" stroke-linecap="round"/>')
  };

  Object.keys(GEM_SHAPES).forEach(function (id) {
    SVG['gem-' + id] = svg(GEM_SHAPES[id](GEM_COLORS[id][0], GEM_COLORS[id][1]));
    SVG['gem-' + id + '-empty'] = svg(GEM_SHAPES[id]('#e4e4e4', '#b3b3b3'));
  });

  // --- the finale (the cloud house): the six coloured lights with their sign, and the three instruments of the rainbow wind ---
  // A light is a colour AND a sign (star, wave, leaf, heart, seed, cloud): the colour is never the only way to tell them apart.
  // 'light-<colour>' is the villager card's badge (level 1), 'branch-<colour>' the empty place it goes to (the same sign, pale, with the colour's ring); level 4 draws its dots on a branch.
  var LIGHT_SIGNS = {
    star: 'M24 12 L27.500 20.500 L37 21 L29.500 27 L32 36 L24 31 L16 36 L18.500 27 L11 21 L20.500 20.500 Z',
    wave: 'M10 28 C14 18 19 18 24 26 C29 34 34 34 38 22 M10 36 C14 28 19 28 24 34 C29 40 34 40 38 32',
    leaf: 'M13 35 C11 20 20 12 36 12 C36 28 28 37 13 35 Z M13 35 L28 20',
    heart: 'M24 37 C10 27 10 15 17 15 C21 15 23 18 24 20 C25 18 27 15 31 15 C38 15 38 27 24 37 Z',
    seed: 'M24 12 C32 18 34 28 24 38 C14 28 16 18 24 12 Z M24 20 L24 33',
    cloud: 'M14 34 C8 34 8 25 15 25 C15 17 27 15 29 23 C36 21 40 33 33 34 Z'
  };
  var LIGHT_COLORS = { red: ['#ef4b4b', '#b02f2f'], blue: ['#4b8def', '#2f5fb0'], yellow: ['#f5cf3b', '#b08f1c'], pink: ['#f07ab0', '#b03f7c'], green: ['#5fbf5a', '#3a8a36'], purple: ['#9a6ae0', '#6a3fb0'] };
  var LIGHT_PAIRS = { red: 'star', blue: 'wave', yellow: 'leaf', pink: 'heart', green: 'seed', purple: 'cloud' };
  Object.keys(LIGHT_PAIRS).forEach(function (c) {
    var f = LIGHT_COLORS[c][0], d = LIGHT_COLORS[c][1], path = LIGHT_SIGNS[LIGHT_PAIRS[c]];
    SVG['light-' + c] = svg('<circle cx="24" cy="24" r="21" fill="' + f + '" stroke="' + d + '" stroke-width="3"/><path d="' + path + '" fill="#fff" fill-opacity=".9" stroke="#fff" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round"/>');
    SVG['branch-' + c] = svg('<circle cx="24" cy="24" r="21" fill="#fbf6e8" stroke="' + f + '" stroke-width="4" stroke-dasharray="5 3"/><path d="' + path + '" fill="none" stroke="' + d + '" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round"/>');
    // 'twig-<colour>': the branch of a gem (level 3 of the finale): the colour's dashed ring, and the shape of the gem it takes inside, pale
    var gem = { red: 'math', blue: 'cognition', yellow: 'language', pink: 'social', green: 'nature', purple: 'creative' }[c];
    SVG['twig-' + c] = svg('<circle cx="24" cy="24" r="21" fill="#fbf6e8" stroke="' + f + '" stroke-width="4" stroke-dasharray="5 3"/><g transform="translate(10.800 10.800) scale(.55)">' + GEM_SHAPES[gem]('#fbf6e8', d) + '</g>');
  });
  SVG['drum'] = svg('<ellipse cx="24" cy="15" rx="17" ry="6" fill="#f3d9a4" stroke="#8a5a2b" stroke-width="3"/><path d="M7 15 V32 C7 36 15 40 24 40 C33 40 41 36 41 32 V15 C41 19 33 21 24 21 C15 21 7 19 7 15 Z" fill="#e0584b" stroke="#8a5a2b" stroke-width="3" stroke-linejoin="round"/><path d="M13 24 L20 38 M24 24 V40 M35 24 L28 38" stroke="#fbe9c8" stroke-width="2" fill="none"/>');
  SVG['bell'] = svg('<path d="M24 5 C14 5 12 15 12 24 C12 31 8 33 8 36 H40 C40 33 36 31 36 24 C36 15 34 5 24 5 Z" fill="#f5cf3b" stroke="#b08f1c" stroke-width="3" stroke-linejoin="round"/><circle cx="24" cy="40" r="4" fill="#b08f1c"/><path d="M17 14 C17 18 17 22 16 26" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"/>');
  SVG['clap'] = svg('<path d="M10 30 L18 12 C19 9 23 10 22 13 L19 22 L25 10 C26 7 30 8 29 11 L25 21 L31 12 C33 10 36 12 35 14 L28 28 C34 28 38 32 34 38 C30 44 18 44 12 38 Z" fill="#ffd9a8" stroke="#b9774a" stroke-width="3" stroke-linejoin="round"/><path d="M6 8 L10 12 M4 17 L9 17 M13 3 L14 8" stroke="#f5a623" stroke-width="3" stroke-linecap="round"/>');

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function text(s) { return String(s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  function isToken(g) { return typeof g === 'string' && g.indexOf('svg:') === 0; }
  function has(name) { return Object.prototype.hasOwnProperty.call(SVG, name); }
  function plain(g) {
    if (g === undefined || g === null) return '';
    if (isToken(g)) { var n = g.slice(4); return has(n) ? SVG[n] : ''; }
    return text(g);
  }

  // ---- real pictures (assets/art/*, listed in assets/art/manifest.js as LE.art.files) ----
  // html(g, artId): when artId names a picture in the manifest, an <img> is drawn that remembers the old emoji / svg drawing
  // (data-fb); if the file is missing or broken the browser's error event swaps the drawing back in. Without artId, or with an
  // id that is not in the manifest, the old drawing is used straight away. Only a string artId counts, so that
  // list.map(LE.glyphs.html) (which passes the index as 2nd argument) keeps working.
  function artFile(id) {
    var A = (typeof globalThis !== 'undefined' && globalThis.LE && globalThis.LE.art) || null;
    return A && A.files && typeof id === 'string' && Object.prototype.hasOwnProperty.call(A.files, id) ? A.files[id] : null;
  }
  // a drawn token that has a real picture (art-map.js TOKENS) is drawn as the picture when no picture is named
  function tokenArt(g) {
    var M = typeof globalThis !== 'undefined' && globalThis.LE && globalThis.LE.artMap;
    return M && M.forToken ? M.forToken(g) : null;
  }
  function html(g, artId) {
    if (typeof artId !== 'string') artId = tokenArt(g);
    var fb = plain(g), f = artFile(artId);
    if (!f) return fb;
    return '<img class="art" src="' + text(f.file) + '" width="' + f.w + '" height="' + f.h + '" alt="" aria-hidden="true" decoding="async" draggable="false" data-art="' + text(artId) + '" data-fb="' + text(fb) + '">';
  }
  // like html(), for a picture whose fallback is ready-made markup (an <img> of an old drawing, a span): data-fb keeps it as it was
  function withFallback(markup, artId) {
    var f = artFile(artId);
    if (!f) return markup;
    return '<img class="art" src="' + text(f.file) + '" width="' + f.w + '" height="' + f.h + '" alt="" aria-hidden="true" decoding="async" draggable="false" data-art="' + text(artId) + '" data-fb="' + text(markup) + '">';
  }
  function names() { return Object.keys(SVG); }
  // Ask the browser to fetch pictures ahead of time (kept in a list so they are not dropped before they load).
  var held = [], heldIds = {};
  function preload(ids) {
    if (typeof Image === 'undefined') return 0;
    var n = 0;
    (ids || []).forEach(function (id) {
      var f = artFile(id); if (!f || heldIds[id]) return;
      heldIds[id] = 1;
      var im = new Image(); im.decoding = 'async'; im.src = f.file; held.push(im); n++;
    });
    return n;
  }
  // a picture that cannot load is replaced by the drawing it stood for (error events do not bubble: listen while capturing)
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('error', function (e) {
      var t = e.target;
      if (!t || t.tagName !== 'IMG' || !t.classList || !t.classList.contains('art') || t.dataset.failed) return;
      t.dataset.failed = '1';
      var fb = t.getAttribute('data-fb') || '';
      var span = document.createElement('span');
      span.className = 'art-fallback';
      span.innerHTML = fb;
      if (t.parentNode) t.parentNode.replaceChild(span, t);
    }, true);
  }

  return { html: html, withFallback: withFallback, isToken: isToken, has: has, names: names, preload: preload, artFile: artFile };
});
