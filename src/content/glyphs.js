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
    'dot-green': dot('#4cc26b', '#2d8a47')
  };

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function text(s) { return String(s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  function isToken(g) { return typeof g === 'string' && g.indexOf('svg:') === 0; }
  function has(name) { return Object.prototype.hasOwnProperty.call(SVG, name); }
  function html(g) {
    if (g === undefined || g === null) return '';
    if (isToken(g)) { var n = g.slice(4); return has(n) ? SVG[n] : ''; }
    return text(g);
  }
  function names() { return Object.keys(SVG); }

  return { html: html, isToken: isToken, has: has, names: names };
});
