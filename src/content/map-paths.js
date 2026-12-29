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

  // ---- the places of the main story that are not on the map yet ----
  // The map above is what a child sees today. Each piece below is added only when its chapter is released (the caller passes the
  // names in `active`), so with nothing active every road, stop and footprint is exactly the one above. Numbers are percent of the
  // picture and were read off assets/art/bg/map-village.webp: pink-roof house (27,45), windmill (82,20), purple-roof house (72,41),
  // the free sky above the middle (50,18). tests/unit/map-paths.test.js checks every pair of places for every combination.
  //   garden:     a short road from the west road (w2) to the door of the pink house.
  //   storyMoved: the story house moves from the empty hill (73,22) to the purple-roof house (72,41), which frees the windmill; its
  //               road runs along the front of the house and on round its east side to the windmill road (n5).
  //   farm:       the windmill (needs storyMoved: the old story house stood where the windmill is).
  //   cloudhouse: the cloud house in the sky above the middle of the village, reached by a path that leaves the west road at its north end (w5) and climbs
  //               east (needs farm). Its place is free sky: the story house plate and the farm plate stand at its right, so the nameplates never meet.
  var EXTRA = {
    garden: { nodes: { stop_garden: [29.5, 53.2] }, edges: [['w2', 'stop_garden']], places: ['garden'], buildings: { garden: { x: 27, y: 45, hw: 5, hh: 6 } } },
    storyMoved: {
      remove: ['n3', 'n4', 'stop_story'],
      nodes: { m1: [66, 49.5], m1b: [74, 49], m2: [79.5, 48], m3: [80, 39.5], stop_story: [71.5, 48.8] },
      edges: [['n2', 'm1'], ['m1', 'stop_story'], ['m1', 'm1b'], ['m1b', 'm2'], ['m2', 'm3'], ['m3', 'n5']],
      places: [], buildings: { story: { x: 72, y: 41, hw: 5.5, hh: 6.5 } }
    },
    farm: { needs: ['storyMoved'], nodes: { stop_farm: [80.5, 28.6] }, edges: [['n5', 'stop_farm']], places: ['farm'], buildings: { farm: { x: 82, y: 20, hw: 6.5, hh: 7.5 } } },
    // sea: the sea concert (chapter 6), on the beach at the lower left (the map picture has a sand beach with shells there): a road leaves the middle of the village south of the orange house, along the bank of the stream
    sea: { nodes: { a1: [40, 79.5], a2: [31, 79], a3: [22, 74], stop_sea: [13, 70] }, edges: [['mid', 'a1'], ['a1', 'a2'], ['a2', 'a3'], ['a3', 'stop_sea']], places: ['sea'], buildings: { sea: { x: 9.5, y: 53, hw: 5.5, hh: 7.5 } } },
    cloudhouse: { needs: ['farm'], nodes: { c1: [37, 29], c2: [42, 26.5], c3: [46.5, 25.5], stop_cloudhouse: [50, 24.8] }, edges: [['w5', 'c1'], ['c1', 'c2'], ['c2', 'c3'], ['c3', 'stop_cloudhouse']], places: ['cloudhouse'], buildings: { cloudhouse: { x: 50, y: 18, hw: 5.5, hh: 6 } } }
  };
  var ACTIVE_ORDER = ['garden', 'storyMoved', 'farm', 'sea', 'cloudhouse'];

  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function copy(o) { var r = {}; Object.keys(o).forEach(function (k) { r[k] = o[k]; }); return r; }
  function graph(nodes, edges, places, buildings) {
    var adj = {};
    Object.keys(nodes).forEach(function (k) { adj[k] = []; });
    edges.forEach(function (e) { adj[e[0]].push(e[1]); adj[e[1]].push(e[0]); });
    return { NODES: nodes, EDGES: edges, PLACES: places, BUILDINGS: buildings, ADJ: adj };
  }
  var BASE = graph(NODES, EDGES, PLACES, BUILDINGS);
  var layouts = {};
  // The map with the given pieces added (a list of 'garden' | 'storyMoved' | 'farm' | 'cloudhouse'); a piece needing another brings it.
  // No argument (or an empty one) is the map of today. Unknown names are ignored.
  // the pieces in use when a caller names none (the page sets them from the released chapters: story-flow.js mapPieces); none = the map of today
  var inUse = [];
  function setActive(list) { inUse = Array.isArray(list) ? list.slice() : []; }
  function layout(active) {
    if (active === undefined) active = inUse;
    var want = {};
    [].concat(active || []).forEach(function (a) {
      if (!has(EXTRA, a)) return;
      want[a] = true;
      (EXTRA[a].needs || []).forEach(function (n) { want[n] = true; if (has(EXTRA, n)) (EXTRA[n].needs || []).forEach(function (m) { want[m] = true; }); });
    });
    var keys = ACTIVE_ORDER.filter(function (k) { return want[k]; });
    if (!keys.length) return BASE;
    var key = keys.join('+');
    if (layouts[key]) return layouts[key];
    var nodes = copy(NODES), edges = EDGES.slice(), places = PLACES.slice(), buildings = copy(BUILDINGS);
    keys.forEach(function (k) {
      var x = EXTRA[k];
      (x.remove || []).forEach(function (n) { delete nodes[n]; });
      edges = edges.filter(function (e) { return (x.remove || []).indexOf(e[0]) === -1 && (x.remove || []).indexOf(e[1]) === -1; });
      Object.keys(x.nodes).forEach(function (n) { nodes[n] = x.nodes[n]; });
      edges = edges.concat(x.edges);
      places = places.concat(x.places);
      Object.keys(x.buildings).forEach(function (b) { buildings[b] = x.buildings[b]; });
    });
    layouts[key] = graph(nodes, edges, places, buildings);
    return layouts[key];
  }

  function dist(a, b) { var dx = (a[0] - b[0]) * ASPECT, dy = a[1] - b[1]; return Math.sqrt(dx * dx + dy * dy); }
  function stop(placeId, active) { var g = layout(active); return has(g.NODES, 'stop_' + placeId) ? { x: g.NODES['stop_' + placeId][0], y: g.NODES['stop_' + placeId][1] } : null; }

  // the shortest way between two nodes along the roads: a list of node names, or null
  function shortest(g, from, to) {
    var NODES = g.NODES, ADJ = g.ADJ;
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
  function nearest(p, active) {
    var g = layout(active), best = null, bd = Infinity;
    Object.keys(g.NODES).forEach(function (k) { var d = dist([p.x, p.y], g.NODES[k]); if (d < bd) { bd = d; best = k; } });
    return best;
  }
  // from: {x, y} where she is (percent). Returns [{x, y}, ...] ending at the stop of the place (the first point is not `from`), or null for an unknown place.
  function route(from, placeId, active) {
    var g = layout(active);
    if (!has(g.NODES, 'stop_' + placeId) || !from) return null;
    var path = shortest(g, nearest(from, active), 'stop_' + placeId);
    return path ? path.map(function (k) { return { x: g.NODES[k][0], y: g.NODES[k][1] }; }) : null;
  }

  return { NODES: NODES, EDGES: EDGES, PLACES: PLACES, BUILDINGS: BUILDINGS, ASPECT: ASPECT, layout: layout, setActive: setActive, ACTIVE: ACTIVE_ORDER.slice(), route: route, stop: stop, nearest: nearest, dist: dist };
});
