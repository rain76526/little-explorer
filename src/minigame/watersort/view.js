/* Colour water sort: what the screen should show for a game state, as plain data, and what should happen (sound, words,
   motion) after each thing the child does. The screen file only draws this and passes taps on to the engine, so every
   decision here can be tested without a browser.
   Wording for assistive technology uses the colour and pattern names of palette.js; none of it is spoken aloud by the
   voice lines (those never say colour names or numbers).
   Classic script: window.LE.minigame.watersort.view and require() in node. */
(function (root, factory) {
  var api;
  if (typeof module === 'object' && module.exports) api = factory(require('./palette.js'));
  else api = factory(root.LE.minigame.watersort.palette);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE.minigame.watersort.view = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (palette) {
  'use strict';

  function layerName(c) { return palette.COLORS[c].name + palette.PATTERNS[palette.PATTERN_OF[c]].name; }

  // "第 3 瓶，從上到下：…" or "第 3 瓶，空瓶"
  function bottleLabel(index, bottle, selected) {
    var n = index + 1, text;
    if (bottle.length === 0) text = '第' + n + '瓶，空瓶';
    else {
      // read from the top down, joining equal neighbours ("兩層天藍橫條")
      var parts = [], i = bottle.length - 1;
      while (i >= 0) {
        var c = bottle[i], k = 0;
        while (i >= 0 && bottle[i] === c) { k++; i--; }
        parts.push((k > 1 ? k + '層' : '1層') + layerName(c));
      }
      text = '第' + n + '瓶，從上到下：' + parts.join('、');
    }
    return text + (selected ? '，已選取' : '');
  }

  // state: an engine state. Returns the picture of the board and the state of every button.
  function board(state) {
    var bottles = state.bottles.map(function (b, i) {
      var sel = state.selected === i;
      return {
        index: i, layers: b.slice(), empty: b.length === 0, full: b.length === state.capacity,
        finished: b.length === state.capacity && b.every(function (x) { return x === b[0]; }),
        selected: sel, label: bottleLabel(i, b, sel)
      };
    });
    return {
      bottles: bottles, selected: state.selected, status: state.status, moves: state.moves,
      undo: { enabled: state.history.length > 0 && state.status !== 'complete' },
      restart: { enabled: state.moves > 0 || state.status === 'dead-end' },
      // which bottles a selected bottle could pour into (shown as a calm hint, never as a mistake)
      targets: null,
      deadEnd: state.status === 'dead-end',
      complete: state.status === 'complete'
    };
  }

  // What to say and show for one engine event. prev: the state before, next: the state after the action.
  // Returns { voice: [ids], live: text for assistive technology, motion: name, mistake: false }.
  // `mistake` is always false on purpose: nothing a child does on this board is a mistake, and nothing is scored.
  function reaction(event, next, ctx) {
    ctx = ctx || {};
    var r = { voice: [], live: '', motion: 'none', mistake: false, bottle: event && event.bottle };
    if (!event) return r;
    switch (event.type) {
      case 'selected': r.live = '已選取第' + (event.bottle + 1) + '瓶'; r.motion = 'lift'; break;
      case 'deselected': r.live = '取消選取'; r.motion = 'drop'; break;
      case 'poured':
        r.live = '從第' + (event.from + 1) + '瓶倒一格進第' + (event.to + 1) + '瓶'; r.motion = 'pour';
        if (next && next.selected === event.from) r.live += '，第' + (event.from + 1) + '瓶還選著';
        if (next.status === 'dead-end') { r.voice = ['watersort.dead-end']; r.live += '。現在沒有可走的步'; }
        break;
      case 'invalid-target': r.voice = ['watersort.invalid-target']; r.live = '第' + (event.to + 1) + '瓶現在不能接水'; r.motion = 'nudge'; break;
      case 'empty-source': r.live = '第' + (event.bottle + 1) + '瓶是空的'; r.motion = 'nudge'; break;
      case 'need-source': r.voice = ['watersort.tap.source']; r.live = '先點一瓶水'; break;
      case 'undone': r.voice = ['watersort.undo']; r.live = '退回一步'; r.motion = 'undo'; break;
      case 'nothing-to-undo': r.live = '已經在最開始'; break;
      case 'restarted': r.voice = ['watersort.restart']; r.live = '重新開始這一關'; r.motion = 'restart'; break;
      default: break;
    }
    if (event.type === 'selected' && ctx.firstSelectThisLevel) r.voice = ['watersort.tap.target'];
    if (next && next.status === 'complete' && event.type === 'poured') { r.motion = 'win'; r.live += '。完成了'; }
    return r;
  }

  // What to say when the level is complete. result: what progress.record returned.
  function completion(result) {
    var saved = !!result && result.saved === true, voice;
    if (!saved) voice = 'watersort.progress-not-saved';          // any reason the result could not be kept: say so, still celebrate on screen
    else if (result.firstTime) voice = 'watersort.complete';
    else if (result.newBest) voice = 'watersort.new-record';
    else voice = 'watersort.completed-again';
    return { voice: [voice], saved: saved, notSaved: !saved, newRecord: saved && !result.firstTime && !!result.newBest };
  }

  return { layerName: layerName, bottleLabel: bottleLabel, board: board, reaction: reaction, completion: completion };
});
