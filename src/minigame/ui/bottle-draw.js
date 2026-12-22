/* Colour water sort: the picture of one bottle, as markup text (no DOM calls, so tests can read it).
   A bottle is one <svg> in picture units of the jar art (see layout.js JAR): the jar picture behind, the liquid layers in
   front clipped to the inside of the jar, a white highlight over the liquid. If the jar picture cannot be loaded the same
   place is drawn by a plain SVG jar, so the board never depends on the picture file.
   Each layer is a colour plus its fixed pattern (palette.js). The pattern is drawn at screen size (a stroke of 3 means 3
   screen pixels), not at picture size, so patterns are as readable on a small bottle as on a big one.
   Classic script: window.LE.minigame.watersort.draw and require() in node. */
(function (root, factory) {
  var api;
  if (typeof module === 'object' && module.exports) api = factory(require('../watersort/palette.js'), require('../watersort/layout.js'));
  else api = factory(root.LE.minigame.watersort.palette, root.LE.minigame.watersort.layout);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE.minigame.watersort.draw = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (palette, layout) {
  'use strict';

  var J = layout.JAR;
  var IMG = 'assets/minigame/watersort-bottle.png';

  // The patterns for one board size. scale = pixels per picture unit; uid keeps ids unique when two boards exist.
  function defsMarkup(uid, scale) {
    var body = '';
    for (var c = 0; c < palette.COLORS.length; c++) {
      // the tile is 24 units in the pattern's own space; scaling by 1/scale makes it 24 screen pixels on a bottle drawn at `scale`
      var p = palette.patternSvg(c, uid).replace('patternUnits="userSpaceOnUse"', 'patternUnits="userSpaceOnUse" patternTransform="scale(' + (1 / scale) + ')"');
      body += p;
    }
    // inside of the jar: straight sides, round bottom
    var x = J.liquidX, y = J.liquidY, w = J.liquidW, h = J.liquidH, r = 22;
    body += '<clipPath id="wsc-' + uid + '"><path d="M' + x + ',' + y + 'h' + w + 'v' + (h - r) + 'q0,' + r + ' -' + r + ',' + r + 'h-' + (w - 2 * r) + 'q-' + r + ',0 -' + r + ',-' + r + 'z"/></clipPath>';
    return '<defs>' + body + '</defs>';
  }

  function jarFallback() {
    // a plain jar in the same place: glass body, lid, strap
    return '<g class="ws-jar-fallback">' +
      '<rect x="' + (J.liquidX - 3) + '" y="' + (J.liquidY - 28) + '" width="' + (J.liquidW + 6) + '" height="' + (J.liquidH + 32) + '" rx="26" fill="#e7f2e1" fill-opacity=".55" stroke="#8a6b4a" stroke-width="5"/>' +
      '<rect x="' + (J.liquidX + 6) + '" y="22" width="' + (J.liquidW - 12) + '" height="40" rx="14" fill="#e0533a" stroke="#8a3a28" stroke-width="4"/>' +
      '</g>';
  }

  // The picture id of colour c's symbol (fixed ids pattern-01 .. pattern-14; the picture source is replaceable, the ids are not).
  function patternArtId(c) { return 'pattern-' + (palette.PATTERN_OF[c] < 9 ? '0' : '') + (palette.PATTERN_OF[c] + 1); }
  // A symbol picture centred on the layer, on the colour's own solid fill. Size on screen: as tall as the layer allows, at most 34 px.
  function symbolMarkup(c, href, plan, top, layerU) {
    var s = plan.scale, px = Math.min(34, plan.layerH - 2, plan.liquidW * 0.5), u = px / s;
    var cx = J.liquidX + J.liquidW / 2, cy = top + layerU / 2;
    return '<image class="ws-symbol" data-color="' + c + '" href="' + href + '" x="' + (cx - u / 2) + '" y="' + (cy - u / 2) + '" width="' + u + '" height="' + u + '"/>';
  }

  // layers: array of colour numbers, bottom first. opts: { uid, plan (from layout.planJar), image (path or null), label,
  //   patterns (optional: { colour number: picture path } for the colours whose symbol picture is available; any other colour keeps its drawn pattern) }
  function bottleMarkup(layers, opts) {
    var uid = opts.uid, plan = opts.plan, s = plan.scale;
    var out = '<svg class="ws-bottle" width="' + plan.cellW + '" height="' + plan.cellH + '" viewBox="' + J.cellX + ' ' + J.cellY + ' ' + J.w + ' ' + J.h + '" overflow="visible" aria-hidden="true" focusable="false">';
    out += opts.image ? '<image class="ws-jar" href="' + opts.image + '" x="0" y="0" width="256" height="256"/>' : jarFallback();
    var layerU = J.liquidH / plan.capacity;
    out += '<g clip-path="url(#wsc-' + uid + ')">';
    for (var i = 0; i < layers.length; i++) {
      var c = layers[i];
      var top = J.liquidY + J.liquidH - (i + 1) * layerU;
      // the pattern tile is centred on the layer (side to side and up and down), so a layer never shows a cut-off half tile
      var ox = J.liquidX + J.liquidW / 2 - 12 / s, oy = top + layerU / 2 - 12 / s;
      var sym = opts.patterns && opts.patterns[c];
      if (sym) {
        out += '<rect class="ws-layer" data-color="' + c + '" x="' + J.liquidX + '" y="' + top + '" width="' + J.liquidW + '" height="' + layerU + '" fill="' + palette.COLORS[c].hex + '"/>' + symbolMarkup(c, sym, plan, top, layerU);
      } else {
        out += '<g transform="translate(' + ox + ' ' + oy + ')"><rect class="ws-layer" data-color="' + c + '" x="' + (J.liquidX - ox) + '" y="' + (top - oy) + '" width="' + J.liquidW + '" height="' + layerU + '" fill="url(#wsp-' + uid + '-' + c + ')"/></g>';
      }
      if (i > 0) out += '<rect x="' + J.liquidX + '" y="' + (J.liquidY + J.liquidH - i * layerU - 0.75) + '" width="' + J.liquidW + '" height="1.5" fill="#000" fill-opacity=".25"/>';   // a thin line between layers
    }
    out += '</g>';
    out += '<rect class="ws-shine" x="' + (J.liquidX + 9) + '" y="' + (J.liquidY + 8) + '" width="7" height="' + (J.liquidH - 40) + '" rx="3.5" fill="#fff" fill-opacity=".5"/>';
    return out + '</svg>';
  }

  return { IMG: IMG, patternArtId: patternArtId, defsMarkup: defsMarkup, bottleMarkup: bottleMarkup, jarFallback: jarFallback };
});
