/* The roads of the village map, as data (percent of the map picture, x to the right, y down; the picture is 3:2).
   NODES are points on the dirt roads of assets/art/bg/map-village.webp; EDGES join neighbours; STOPS are the spot where the
   explorer stands for each place (beside the building, never on it). route(from, placeId) gives the points she walks through:
   from where she is now to the nearest road point, along the shortest road, to the stop. The roads were laid so that no road to
   a place passes through another place (tests/unit/map-paths.test.js checks every pair against the building footprints).
   Pure data and functions, no page. Classic script: window.LE.mapPaths and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.mapPaths = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var ASPECT = 1.5; // map width / height: a step of 1 in x is 1.5 times as long on screen as a step of 1 in y
  var NODES = {
    bridge: [46.5, 85], mid: [45.5, 77], hub: [47, 71],
    pw: [40, 64], pe: [57, 62],
    // west road to the forest
    w1: [36, 59], w2: [32, 54.5], w3: [32, 46.5], w4: [32.5, 39.5], w5: [30, 34.5],
    // north steps of the school (little games)
    g1: [44, 57],
    // north-east road to the story house
    n1: [58, 53], n2: [60.5, 49.5], n3: [69, 45.5], n4: [77, 38], n5: [79, 32],
    // south-east road from the bridge, round the back of the shop, to the home
    s1: [58, 84], s2: [66, 80], s3: [73, 75], s4: [77, 70],
    // the places
    stop_logic: [22, 32.5], stop_games: [52, 54], stop_story: [80, 27], stop_math: [73, 64], stop_home: [81, 68]
  };
  var EDGES = [
    ['bridge', 'mid'], ['mid', 'hub'], ['hub', 'pw'], ['hub', 'pe'],
    ['pw', 'w1'], ['w1', 'w2'], ['w2', 'w3'], ['w3', 'w4'], ['w4', 'w5'], ['w5', 'stop_logic'],
    ['pw', 'g1'], ['g1', 'stop_games'],
    ['pe', 'n1'], ['n1', 'n2'], ['n2', 'n3'], ['n3', 'n4'], ['n4', 'n5'], ['n5', 'stop_story'],
    ['pe', 'stop_math'],
    ['bridge', 's1'], ['s1', 's2'], ['s2', 's3'], ['s3', 's4'], ['s4', 'stop_math'], ['s4', 'stop_home']
  ];
  var PLACES = ['logic', 'games', 'story', 'math', 'home'];
  // where each place button is (the same numbers as index.html: left / top, percent) and the footprint of its building
  // (half width, half height, percent) that a road to another place must not enter
  var BUILDINGS = {
    logic: { x: 16, y: 20, hw: 6, hh: 9 }, games: { x: 45, y: 44, hw: 6, hh: 9 }, story: { x: 73, y: 22, hw: 6, hh: 9 },
    math: { x: 66, y: 60, hw: 6, hh: 9 }, home: { x: 88, y: 64, hw: 6, hh: 9 }
  };

  var ADJ = {};
  Object.keys(NODES).forEach(function (k) { ADJ[k] = []; });
  EDGES.forEach(function (e) { ADJ[e[0]].push(e[1]); ADJ[e[1]].push(e[0]); });

  function dist(a, b) { var dx = (a[0] - b[0]) * ASPECT, dy = a[1] - b[1]; return Math.sqrt(dx * dx + dy * dy); }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function stop(placeId) { return has(NODES, 'stop_' + placeId) ? { x: NODES['stop_' + placeId][0], y: NODES['stop_' + placeId][1] } : null; }

  // the shortest way between two nodes along the roads: a list of node names, or null
  function shortest(from, to) {
    var d = {}, prev = {}, todo = Object.keys(NODES);
    todo.forEach(function (k) { d[k] = Infinity; });
    d[from] = 0;
    while (todo.length) {
      var best = 0;
      for (var i = 1; i < todo.length; i++) if (d[todo[i]] < d[todo[best]]) best = i;
      var u = todo.splice(best, 1)[0];
      if (d[u] === Infinity) break;
      if (u === to) break;
      if (u !== from && u.indexOf('stop_') === 0) continue; // a stop is a place to end at, never a way through
      ADJ[u].forEach(function (v) {
        var nd = d[u] + dist(NODES[u], NODES[v]);
        if (nd < d[v]) { d[v] = nd; prev[v] = u; }
      });
    }
    if (d[to] === Infinity) return null;
    var path = [to];
    while (path[0] !== from) path.unshift(prev[path[0]]);
    return path;
  }
  function nearest(p) {
    var best = null, bd = Infinity;
    Object.keys(NODES).forEach(function (k) { var d = dist([p.x, p.y], NODES[k]); if (d < bd) { bd = d; best = k; } });
    return best;
  }
  // from: {x, y} where she is (percent). Returns [{x, y}, ...] ending at the stop of the place (the first point is not `from`), or null for an unknown place.
  function route(from, placeId) {
    if (!has(NODES, 'stop_' + placeId) || !from) return null;
    var path = shortest(nearest(from), 'stop_' + placeId);
    return path ? path.map(function (k) { return { x: NODES[k][0], y: NODES[k][1] }; }) : null;
  }

  return { NODES: NODES, EDGES: EDGES, PLACES: PLACES, BUILDINGS: BUILDINGS, ASPECT: ASPECT, route: route, stop: stop, nearest: nearest, dist: dist };
});
