/* Big background pictures (map, living room). The old drawing stays the default in the stylesheet; when a picture is listed in the
   manifest, the page gets a class (art-map, ...) at once so the new look is there from the first paint, and the class is taken
   away again if the file turns out to be missing or broken, which brings the old drawing back. Classic script: LE.artBg. */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : null;
  if (!root) return;
  var LE = root.LE = root.LE || {};
  function use(id, cls) {
    var f = LE.art && LE.art.files && LE.art.files[id];
    if (!f || !root.Image) return false;
    var el = document.documentElement;
    el.classList.add(cls);
    var im = new Image();
    im.onerror = function () { el.classList.remove(cls); };
    im.src = f.file;
    return true;
  }
  LE.artBg = { use: use };
  use('map-village', 'art-map');
  use('home-living-room-empty', 'art-home');
  use('wall.wood', 'art-wall-wood');
  use('wall.rainbow', 'art-wall-rainbow');
  use('wall.star', 'art-wall-star');
})();
