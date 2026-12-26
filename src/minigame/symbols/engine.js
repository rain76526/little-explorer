/* The symbol practice (zhuyin now, the letters later): the rules, with no screen and no sound in it.
   A CONTENT table says what the symbols are; this file only groups, asks and judges:
     content = { id, symbols: [{ id, glyph, word, head, art }], groups: [[symbolId, ...], ...], conflicts: [[symbolId, symbolId], ...] }
       word   the word the child hears after a right answer (its own recording); art the picture id of that word;
       head   true when the word BEGINS with the sound of the symbol (only those may be asked in the "which picture starts like this" round);
       alike  (letters) the names that sound alike: a question avoids two of them among its choices when it can
       cases  true for letters: a pair of cards is a capital and its small letter (each card has face 'upper' or 'lower')
       prefix  the start of the recording file names (zhuyin: zy -> zy-b.mp3 for the symbol, zy-b-word.mp3 for its word)
       conflicts  two symbols whose pictures show the same thing (or nearly): never shown as choices of one question.
   Three rounds for a group:
     sound    A  a sound is played, the child picks the symbol (4 or 5 questions, 3 choices)
     picture  B  a symbol is shown, the child picks the picture whose word begins with it (only when the group has three symbols whose word begins with their sound)
     pairs    C  three pairs of cards (six cards): touch two that are the same
   Nothing is counted against the child: a wrong touch only changes what the screen offers next (see Question.wrong).
   Classic script: window.LE.minigame.symbols and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.symbols = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var KINDS = ['sound', 'picture', 'pairs'];
  var CHOICES = 3, PAIRS = 3, FLIP_BACK_MS = 1200;
  // wrong touches of one question: the 1st says "again", the 2nd shows the hand, from the 3rd one wrong choice fades; two choices always stay
  var HAND_AT = 2, FADE_FROM = 3, MIN_LEFT = 2;

  function shuffled(rng, list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function validate(content) {
    var ids = {}, errors = [];
    (content.symbols || []).forEach(function (s) {
      if (!s || !s.id || !s.glyph) errors.push('a symbol needs an id and a glyph');
      else if (ids[s.id]) errors.push('twice: ' + s.id); else ids[s.id] = s;
    });
    var seen = {};
    (content.groups || []).forEach(function (g, i) {
      if (!g.length) errors.push('empty group ' + i);
      g.forEach(function (id) { if (!ids[id]) errors.push('group ' + i + ' names an unknown symbol ' + id); else if (seen[id]) errors.push('in two groups: ' + id); else seen[id] = 1; });
    });
    Object.keys(ids).forEach(function (id) { if (!seen[id]) errors.push('in no group: ' + id); });
    (content.conflicts || []).forEach(function (p) {
      (content.groups || []).forEach(function (g, i) { if (g.indexOf(p[0]) >= 0 && g.indexOf(p[1]) >= 0) errors.push('group ' + i + ' holds two that are easy to mix up: ' + p[0] + ' ' + p[1]); });
    });
    return errors;
  }
  function create(content) {
    var by = {};
    content.symbols.forEach(function (s) { by[s.id] = s; });
    var groupOf = {};
    content.groups.forEach(function (g, i) { g.forEach(function (id) { groupOf[id] = i; }); });
    var clash = {};
    (content.conflicts || []).forEach(function (p) { (clash[p[0]] = clash[p[0]] || {})[p[1]] = 1; (clash[p[1]] = clash[p[1]] || {})[p[0]] = 1; });
    function conflicts(a, b) { return !!(clash[a] && clash[a][b]); }
    function symbol(id) { return by[id] || null; }
    function groupIds(g) { return content.groups[g].slice(); }
    // every symbol of this group and of the groups before it (what a child may have met already)
    function upTo(g) { var out = []; for (var i = 0; i <= g; i++) out = out.concat(content.groups[i]); return out; }
    function heads(ids, hasArt) { return ids.filter(function (id) { return by[id].head && (!hasArt || hasArt(by[id].art)); }); }
    // the kinds a group offers: the "which picture" round needs three symbols of the group whose word begins with the sound AND whose picture exists
    // (hasArt(artId) says which pictures do; left out = all of them), and three pictures to choose from in all
    function kindsOf(g, hasArt) { return heads(content.groups[g], hasArt).length >= 3 && heads(upTo(g), hasArt).length >= 3 ? ['sound', 'picture', 'pairs'] : ['sound', 'pairs']; }
    function countOf(g, kind, hasArt) { var n = kind === 'picture' ? heads(content.groups[g], hasArt).length : content.groups[g].length; return n >= 4 ? 5 : 4; }

    // the answers of a round: every symbol of the group in a shuffled order, again and again, never the same one twice in a row
    function answers(rng, pool, n) {
      var out = [];
      while (out.length < n) {
        var round = shuffled(rng, pool);
        if (out.length && round[0] === out[out.length - 1] && round.length > 1) round.push(round.shift());
        out = out.concat(round);
      }
      return out.slice(0, n);
    }
    function choicesFor(rng, answer, pool) {
      var others = shuffled(rng, pool.filter(function (id) { return id !== answer; })), picked = [answer], i;
      // first choice: letters that do not look alike and (content.alike) not two that sound alike; then the same without the sound rule
      var sounds = content.alike || [];
      for (i = 0; i < others.length && picked.length < CHOICES; i++) {
        if (picked.every(function (p) { return !conflicts(p, others[i]) && !(sounds.indexOf(p) >= 0 && sounds.indexOf(others[i]) >= 0); })) picked.push(others[i]);
      }
      for (i = 0; i < others.length && picked.length < CHOICES; i++) {
        if (picked.indexOf(others[i]) < 0 && picked.every(function (p) { return !conflicts(p, others[i]); })) picked.push(others[i]);
      }
      return shuffled(rng, picked);
    }
    // a round: { kind, group, questions: [{ answer, choices: [symbolId] }] } or, for pairs, { kind, group, cards: [{ uid, symbol }] }
    function round(g, kind, rng, hasArt) {
      var ids = content.groups[g];
      if (kind === 'pairs') {
        var six = shuffled(rng, ids).slice(0, PAIRS), cards = [], n = 0;
        // content.cases (the letters): the two cards of a pair show the capital and the small letter (face 'upper' / 'lower'); they are still one symbol
        six.forEach(function (id) {
          cards.push(content.cases ? { uid: ++n, symbol: id, face: 'upper' } : { uid: ++n, symbol: id });
          cards.push(content.cases ? { uid: ++n, symbol: id, face: 'lower' } : { uid: ++n, symbol: id });
        });
        return { kind: kind, group: g, cards: shuffled(rng, cards) };
      }
      var pool = kind === 'picture' ? heads(ids, hasArt) : ids, wide = kind === 'picture' ? heads(upTo(g), hasArt) : upTo(g);
      var qs = answers(rng, pool, countOf(g, kind, hasArt)).map(function (a) { return { answer: a, choices: choicesFor(rng, a, wide) }; });
      return { kind: kind, group: g, questions: qs };
    }

    // one question being answered: pick(symbolId) -> { right } or { right:false, n, action, fade }
    //   action 'again' (1st wrong), 'hand' (2nd), 'fade' (3rd and later: `fade` is the choice that goes pale; none when two are left)
    function question(q) {
      var wrongs = 0, faded = [];
      return {
        choices: function () { return q.choices.slice(); },
        faded: function () { return faded.slice(); },
        left: function () { return q.choices.filter(function (c) { return faded.indexOf(c) < 0; }); },
        pick: function (id) {
          if (faded.indexOf(id) >= 0 || q.choices.indexOf(id) < 0) return { right: false, ignored: true };
          if (id === q.answer) return { right: true };
          wrongs++;
          if (wrongs < HAND_AT) return { right: false, n: wrongs, action: 'again' };
          if (wrongs < FADE_FROM) return { right: false, n: wrongs, action: 'hand' };
          // the wrong choice just touched goes pale, but only while more than two stay (the right one and one more)
          if (this.left().length > MIN_LEFT) { faded.push(id); return { right: false, n: wrongs, action: 'fade', fade: id }; }
          return { right: false, n: wrongs, action: 'fade', fade: null };
        }
      };
    }

    // the pair cards: flip(uid) -> what happened. Two open cards that are the same stay open (matched); two that differ are told to turn back
    function board(r) {
      var open = [], matched = {}, busy = false;
      function card(uid) { return r.cards.filter(function (c) { return c.uid === uid; })[0]; }
      return {
        cards: function () { return r.cards.slice(); },
        isMatched: function (uid) { return !!matched[uid]; },
        isOpen: function (uid) { return open.indexOf(uid) >= 0; },
        done: function () { return r.cards.every(function (c) { return matched[c.uid]; }); },
        busy: function () { return busy; },
        // flip: { ok:false } (not allowed now) | { ok:true, symbol, second:false } | { ok:true, second:true, match:true, uids } | { ok:true, second:true, match:false, uids }
        flip: function (uid) {
          var c = card(uid);
          if (!c || busy || matched[uid] || open.indexOf(uid) >= 0) return { ok: false };
          open.push(uid);
          if (open.length === 1) return { ok: true, symbol: c.symbol, second: false };
          var a = card(open[0]), same = a.symbol === c.symbol, uids = open.slice();
          if (same) { matched[open[0]] = matched[uid] = true; open = []; return { ok: true, symbol: c.symbol, second: true, match: true, uids: uids, done: this.done() }; }
          busy = true;
          return { ok: true, symbol: c.symbol, second: true, match: false, uids: uids };
        },
        // the screen calls this when the two wrong cards have turned back
        turnBack: function () { open = []; busy = false; }
      };
    }

    // a group with a recording for every symbol and its word (`has(file)` says which files exist) is one the child can be given
    function files(id) { var p = (content.prefix || 'zy') + '-' + id; return [p + '.mp3', p + '-word.mp3']; }
    function available(g, has) { return content.groups[g].every(function (id) { return files(id).every(has); }); }
    function availableGroups(has) { return content.groups.map(function (_, i) { return i; }).filter(function (i) { return available(i, has); }); }

    return { content: content, symbol: symbol, groupIds: groupIds, groupOf: function (id) { return groupOf[id]; }, groupCount: function () { return content.groups.length; },
      kindsOf: kindsOf, round: round, question: question, board: board, conflicts: conflicts, files: files, available: available, availableGroups: availableGroups };
  }

  return { KINDS: KINDS, CHOICES: CHOICES, PAIRS: PAIRS, FLIP_BACK_MS: FLIP_BACK_MS, HAND_AT: HAND_AT, FADE_FROM: FADE_FROM, MIN_LEFT: MIN_LEFT, validate: validate, create: create, shuffled: shuffled };
});
