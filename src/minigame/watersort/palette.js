/* Colour water sort: the 14 liquids. Colour is never the only clue: every liquid also has its own pattern, fixed to it,
   drawn on the liquid in a mark colour (white or near black) that stays readable on that liquid.
   The colours were searched for with these measured limits (checked again by tests/unit/minigame-palette.test.js, and
   the measured smallest values are written in docs/WATERSORT-REPORT.md):
     - every two liquids differ by CIE DeltaE 2000 >= 18;
     - after a colour-vision simulation (protan, deutan, tritan; Machado 2009, full severity) every two liquids still
       differ by DeltaE 2000 >= 8;
     - the mark colour on its liquid has WCAG contrast >= 4.5;
     - pattern strokes are at least 3 units wide and the clear space between separate marks at least 6 units
       (tile is 24 x 24 units; the unit is a drawing unit, the screen size is decided by the layout);
     - every two patterns look different even when one is shifted over the other.
   The colour numbers and pattern drawings are placeholders for final art but the ids stay fixed: a level only ever says
   "colour 3", so replacing a colour or a pattern never changes any level.
   A pattern is a list of shapes on a 24 x 24 tile that repeats; shapes crossing the tile edge are drawn again on the
   neighbouring tiles. Classic script: window.LE.minigame.watersort.palette and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.watersort = root.LE.minigame.watersort || {};
    root.LE.minigame.watersort.palette = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var TILE = 24;
  var LIMITS = { deltaE: 18, deltaECvd: 8, contrast: 4.5, stroke: 3, gap: 6, patternDifference: 0.1 };
  var WHITE = '#ffffff', DARK = '#202020';

  // index = colour number used by levels. name is for assistive technology only; it is never spoken aloud.
  var COLORS = [
    { name: '天藍', hex: '#50e8f2', mark: DARK },
    { name: '淺綠', hex: '#aae2ac', mark: DARK },
    { name: '橄欖', hex: '#776b18', mark: WHITE },
    { name: '亮藍', hex: '#5056ef', mark: WHITE },
    { name: '粉紫', hex: '#c08eb9', mark: DARK },
    { name: '杏橘', hex: '#e8ad6a', mark: DARK },
    { name: '深青', hex: '#08786f', mark: WHITE },
    { name: '深紫', hex: '#48416f', mark: WHITE },
    { name: '黃綠', hex: '#739e1f', mark: DARK },
    { name: '莓紅', hex: '#a63358', mark: WHITE },
    { name: '淺藍', hex: '#8eaaf2', mark: DARK },
    { name: '深綠', hex: '#02530a', mark: WHITE },
    { name: '亮黃', hex: '#cedf1b', mark: DARK },
    { name: '珊瑚', hex: '#d2776f', mark: DARK }
  ];

  function L(x1, y1, x2, y2, w) { return { t: 'line', x1: x1, y1: y1, x2: x2, y2: y2, w: w }; }
  function C(cx, cy, r) { return { t: 'dot', cx: cx, cy: cy, r: r }; }
  function R(cx, cy, r, w) { return { t: 'ring', cx: cx, cy: cy, r: r, w: w }; }
  function Q(x, y, s) { return { t: 'square', x: x, y: y, s: s }; }
  function Z(points, w) { return { t: 'path', points: points, w: w }; }   // thick open line through points

  var PATTERNS = [
    { id: 'stripes-flat', name: '橫條', shapes: [L(0, 6, 24, 6, 3), L(0, 18, 24, 18, 3)] },
    { id: 'stripes-upright', name: '直條', shapes: [L(6, 0, 6, 24, 3), L(18, 0, 18, 24, 3)] },
    { id: 'slant-up', name: '斜線', shapes: [L(-6, 30, 30, -6, 3)] },
    { id: 'slant-down', name: '反斜線', shapes: [L(-6, -6, 30, 30, 3)] },
    { id: 'dots-small', name: '小點', shapes: [C(6, 6, 2.5), C(18, 6, 2.5), C(6, 18, 2.5), C(18, 18, 2.5)] },
    { id: 'dot-big', name: '大圓點', shapes: [C(12, 12, 7.5)] },
    { id: 'squares', name: '方塊', shapes: [Q(3, 3, 6), Q(15, 15, 6)] },
    { id: 'grid', name: '格子', shapes: [L(12, 0, 12, 24, 3), L(0, 12, 24, 12, 3)] },
    { id: 'slant-cross', name: '斜交叉', shapes: [L(-6, 30, 30, -6, 3), L(-6, -6, 30, 30, 3)] },
    { id: 'zigzag', name: '鋸齒', shapes: [Z([[-6, 16], [0, 8], [6, 16], [12, 8], [18, 16], [24, 8], [30, 16]], 3)] },
    { id: 'triangle-line', name: '三角框', shapes: [Z([[12, 5], [19, 18], [5, 18], [12, 5]], 3)] },
    { id: 'rings', name: '圓圈', shapes: [R(12, 12, 6, 3)] },
    { id: 'plus', name: '十字', shapes: [L(12, 6, 12, 18, 3), L(6, 12, 18, 12, 3)] },
    { id: 'bricks', name: '短橫條', shapes: [L(1, 6, 11, 6, 3), L(13, 18, 23, 18, 3)] }
  ];
  // colour number -> pattern index (fixed; never derived from play order)
  var PATTERN_OF = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

  // ---------- colour maths ----------
  function toLinear(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function fromLinear(v) { v = Math.max(0, Math.min(1, v)); return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055); }
  function hexToRgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); }
  function toLab(rgb) {
    var lin = rgb.map(toLinear), r = lin[0], g = lin[1], b = lin[2];
    var X = 0.4124564 * r + 0.3575761 * g + 0.1804375 * b, Y = 0.2126729 * r + 0.7151522 * g + 0.0721750 * b, Z = 0.0193339 * r + 0.1191920 * g + 0.9503041 * b;
    function f(t) { return t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116; }
    var fx = f(X / 0.95047), fy = f(Y), fz = f(Z / 1.08883);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }
  function luminance(rgb) { var l = rgb.map(toLinear); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; }
  function contrast(a, b) { var la = luminance(a), lb = luminance(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); }
  function deltaE2000(l1, l2) {
    var rad = Math.PI / 180, deg = 180 / Math.PI;
    var L1 = l1[0], a1 = l1[1], b1 = l1[2], L2 = l2[0], a2 = l2[1], b2 = l2[2];
    var C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cb = (C1 + C2) / 2;
    var G = 0.5 * (1 - Math.sqrt(Math.pow(Cb, 7) / (Math.pow(Cb, 7) + Math.pow(25, 7))));
    var a1p = (1 + G) * a1, a2p = (1 + G) * a2, C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
    function hue(b, a) { if (b === 0 && a === 0) return 0; var x = Math.atan2(b, a) * deg; return x < 0 ? x + 360 : x; }
    var h1p = hue(b1, a1p), h2p = hue(b2, a2p);
    var dLp = L2 - L1, dCp = C2p - C1p, dhp = 0;
    if (C1p * C2p !== 0) { dhp = h2p - h1p; if (dhp > 180) dhp -= 360; else if (dhp < -180) dhp += 360; }
    var dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(dhp * rad / 2);
    var Lbp = (L1 + L2) / 2, Cbp = (C1p + C2p) / 2, hbp;
    if (C1p * C2p === 0) hbp = h1p + h2p;
    else if (Math.abs(h1p - h2p) <= 180) hbp = (h1p + h2p) / 2;
    else hbp = (h1p + h2p + (h1p + h2p < 360 ? 360 : -360)) / 2;
    var T = 1 - 0.17 * Math.cos((hbp - 30) * rad) + 0.24 * Math.cos(2 * hbp * rad) + 0.32 * Math.cos((3 * hbp + 6) * rad) - 0.20 * Math.cos((4 * hbp - 63) * rad);
    var dTh = 30 * Math.exp(-Math.pow((hbp - 275) / 25, 2));
    var Rc = 2 * Math.sqrt(Math.pow(Cbp, 7) / (Math.pow(Cbp, 7) + Math.pow(25, 7)));
    var Sl = 1 + 0.015 * Math.pow(Lbp - 50, 2) / Math.sqrt(20 + Math.pow(Lbp - 50, 2)), Sc = 1 + 0.045 * Cbp, Sh = 1 + 0.015 * Cbp * T;
    var Rt = -Math.sin(2 * dTh * rad) * Rc;
    return Math.sqrt(Math.pow(dLp / Sl, 2) + Math.pow(dCp / Sc, 2) + Math.pow(dHp / Sh, 2) + Rt * (dCp / Sc) * (dHp / Sh));
  }
  // Machado, Oliveira and Fernandes 2009, full severity, in linear RGB
  var CVD = {
    protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
    deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
    tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]]
  };
  function simulate(rgb, kind) {
    var v = rgb.map(toLinear), M = CVD[kind];
    return M.map(function (row) { return fromLinear(row[0] * v[0] + row[1] * v[1] + row[2] * v[2]); });
  }

  // measured values for every pair, used by the tests and the report
  function measureColors() {
    var labs = COLORS.map(function (c) { return toLab(hexToRgb(c.hex)); });
    var sims = {};
    Object.keys(CVD).forEach(function (k) { sims[k] = COLORS.map(function (c) { return toLab(simulate(hexToRgb(c.hex), k)); }); });
    var out = { minDeltaE: Infinity, minDeltaECvd: { protan: Infinity, deutan: Infinity, tritan: Infinity }, minContrast: Infinity, worst: {} };
    for (var i = 0; i < COLORS.length; i++) {
      var cr = contrast(hexToRgb(COLORS[i].mark), hexToRgb(COLORS[i].hex));
      if (cr < out.minContrast) out.minContrast = cr;
      for (var j = i + 1; j < COLORS.length; j++) {
        var d = deltaE2000(labs[i], labs[j]);
        if (d < out.minDeltaE) { out.minDeltaE = d; out.worst.deltaE = [i, j]; }
        Object.keys(CVD).forEach(function (k) {
          var e = deltaE2000(sims[k][i], sims[k][j]);
          if (e < out.minDeltaECvd[k]) { out.minDeltaECvd[k] = e; out.worst[k] = [i, j]; }
        });
      }
    }
    return out;
  }

  // ---------- pattern drawing and measuring ----------
  function segDist(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
    var t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }
  function inPoly(px, py, pts) {
    var inside = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function hit(shape, x, y) {
    switch (shape.t) {
      case 'line': return segDist(x, y, shape.x1, shape.y1, shape.x2, shape.y2) <= shape.w / 2;
      case 'dot': return Math.hypot(x - shape.cx, y - shape.cy) <= shape.r;
      case 'ring': return Math.abs(Math.hypot(x - shape.cx, y - shape.cy) - shape.r) <= shape.w / 2;
      case 'square': return x >= shape.x && x <= shape.x + shape.s && y >= shape.y && y <= shape.y + shape.s;
      case 'poly': return inPoly(x, y, shape.points);
      case 'path':
        for (var i = 0; i + 1 < shape.points.length; i++) {
          var a = shape.points[i], b = shape.points[i + 1];
          if (segDist(x, y, a[0], a[1], b[0], b[1]) <= shape.w / 2) return true;
        }
        return false;
    }
    return false;
  }
  // The pattern as a size x size grid of 0/1 (one tile, repeating), sampled at pixel centres.
  function rasterize(patternId, size) {
    var pat = PATTERNS.filter(function (p) { return p.id === patternId; })[0];
    var grid = [], k = TILE / size;
    for (var y = 0; y < size; y++) {
      var row = [];
      for (var x = 0; x < size; x++) {
        var px = (x + 0.5) * k, py = (y + 0.5) * k, ink = 0;
        for (var s = 0; s < pat.shapes.length && !ink; s++) {
          for (var ox = -1; ox <= 1 && !ink; ox++) for (var oy = -1; oy <= 1 && !ink; oy++) if (hit(pat.shapes[s], px + ox * TILE, py + oy * TILE)) ink = 1;
        }
        row.push(ink);
      }
      grid.push(row);
    }
    return grid;
  }
  function inkFraction(grid) { var n = 0, t = 0; grid.forEach(function (r) { r.forEach(function (v) { n += v; t++; }); }); return n / t; }
  // How different two patterns are: the smallest share of the tile that differs, over every way of sliding one over the other.
  function patternDifference(idA, idB, size) {
    size = size || 24;
    var a = rasterize(idA, size), b = rasterize(idB, size), best = 1;
    for (var dx = 0; dx < size; dx++) for (var dy = 0; dy < size; dy++) {
      var diff = 0;
      for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) if (a[y][x] !== b[(y + dy) % size][(x + dx) % size]) diff++;
      var f = diff / (size * size);
      if (f < best) best = f;
    }
    return best;
  }
  // Smallest clear space between two separate marks (marks that touch or cross count as one), in tile units.
  function minGap(patternId) {
    var size = 48, k = TILE / size, g = rasterize(patternId, size), n = 3 * size;
    function at(x, y) { return g[((y % size) + size) % size][((x % size) + size) % size]; }
    var label = [], comps = 0, x, y;
    for (y = 0; y < n; y++) { label.push(new Array(n).fill(0)); }
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      if (!at(x, y) || label[y][x]) continue;
      comps++; var stack = [[x, y]]; label[y][x] = comps;
      while (stack.length) {
        var p = stack.pop();
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          var nx = p[0] + dx, ny = p[1] + dy;
          if (nx < 0 || ny < 0 || nx >= n || ny >= n || !at(nx, ny) || label[ny][nx]) continue;
          label[ny][nx] = comps; stack.push([nx, ny]);
        }
      }
    }
    // only marks that reach the middle tile matter; compare each middle-tile ink pixel with ink pixels of other marks
    var best = Infinity, mid = [], all = [];
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) if (label[y][x]) {
      all.push([x, y, label[y][x]]);
      if (x >= size && x < 2 * size && y >= size && y < 2 * size) mid.push([x, y, label[y][x]]);
    }
    if (comps <= 1) return Infinity;
    mid.forEach(function (m) {
      for (var i = 0; i < all.length; i++) {
        if (all[i][2] === m[2]) continue;
        var d = Math.hypot(all[i][0] - m[0], all[i][1] - m[1]);
        if (d < best) best = d;
      }
    });
    return Math.max(0, (best - 1) * k);   // pixel centres are one pixel wider than the clear space
  }
  // For marks that join into one net (grid, crossed slants): the widest round blob of clear space left between them.
  function openSpace(patternId) {
    var size = 48, k = TILE / size, g = rasterize(patternId, size), best = 0;
    for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
      if (g[y][x]) continue;
      var near = Infinity;
      for (var dy = -size / 2; dy <= size / 2; dy++) for (var dx = -size / 2; dx <= size / 2; dx++) {
        if (g[(((y + dy) % size) + size) % size][(((x + dx) % size) + size) % size]) { var d = Math.hypot(dx, dy); if (d < near) near = d; }
      }
      if (near > best) best = near;
    }
    return 2 * (best - 0.5) * k;
  }
  function minStroke(patternId) {
    var pat = PATTERNS.filter(function (p) { return p.id === patternId; })[0], m = Infinity;
    pat.shapes.forEach(function (s) {
      var w = s.t === 'dot' ? s.r * 2 : s.t === 'square' ? s.s : (s.t === 'poly' ? 6 : s.w);
      if (w < m) m = w;
    });
    return m;
  }

  function patternSvg(colorIndex, uid) {
    var c = COLORS[colorIndex], pat = PATTERNS[PATTERN_OF[colorIndex]], id = 'wsp-' + uid + '-' + colorIndex;
    var body = '';
    pat.shapes.forEach(function (s) {
      var m = 'stroke="' + c.mark + '" fill="none" stroke-linecap="butt"';
      var f = 'fill="' + c.mark + '"';
      for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) {
        var t = ' transform="translate(' + (ox * TILE) + ' ' + (oy * TILE) + ')"';
        if (s.t === 'line') body += '<line x1="' + s.x1 + '" y1="' + s.y1 + '" x2="' + s.x2 + '" y2="' + s.y2 + '" ' + m + ' stroke-width="' + s.w + '"' + t + '/>';
        else if (s.t === 'dot') body += '<circle cx="' + s.cx + '" cy="' + s.cy + '" r="' + s.r + '" ' + f + t + '/>';
        else if (s.t === 'ring') body += '<circle cx="' + s.cx + '" cy="' + s.cy + '" r="' + s.r + '" ' + m + ' stroke-width="' + s.w + '"' + t + '/>';
        else if (s.t === 'square') body += '<rect x="' + s.x + '" y="' + s.y + '" width="' + s.s + '" height="' + s.s + '" ' + f + t + '/>';
        else if (s.t === 'poly') body += '<polygon points="' + s.points.map(function (p) { return p.join(','); }).join(' ') + '" ' + f + t + '/>';
        else if (s.t === 'path') body += '<polyline points="' + s.points.map(function (p) { return p.join(','); }).join(' ') + '" ' + m + ' stroke-width="' + s.w + '" stroke-linejoin="round"' + t + '/>';
      }
    });
    return '<pattern id="' + id + '" width="' + TILE + '" height="' + TILE + '" patternUnits="userSpaceOnUse"><rect width="' + TILE + '" height="' + TILE + '" fill="' + c.hex + '"/>' + body + '</pattern>';
  }

  return {
    TILE: TILE, LIMITS: LIMITS, COLORS: COLORS, PATTERNS: PATTERNS, PATTERN_OF: PATTERN_OF,
    hexToRgb: hexToRgb, toLab: toLab, deltaE2000: deltaE2000, contrast: contrast, simulate: simulate, measureColors: measureColors,
    rasterize: rasterize, inkFraction: inkFraction, patternDifference: patternDifference, minGap: minGap, openSpace: openSpace, minStroke: minStroke, patternSvg: patternSvg,
    patternIdOf: function (color) { return PATTERNS[PATTERN_OF[color]].id; }
  };
});
