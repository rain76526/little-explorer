/* The explorer's outfits (who she or he is, what is in the wardrobe, what is worn). Pure: every function returns a new
   state and never mutates its input, never touches the browser, the clock or storage.
   Rules in one place:
   - two characters, 'girl' and 'boy'. Each has a plain explorer (free, always there) and two outfits that only that
     character can wear: princess-a / princess-b for the girl, prince-a / prince-b for the boy;
   - tap on an outfit that is worn: back to the plain explorer (free);
   - tap on an outfit that is owned: wear it (free);
   - tap on an outfit that is not owned: pay the whole price and wear it at once, or change nothing (not enough coins);
   - the explorer itself ('explorer') can always be tapped: it is worn at once.
   "Available" is decided by the caller (avail(setId) -> bool: does that set have all its pictures?). Anything that is
   not available is not shown, not sold and not worn: the plain explorer of the character is drawn instead.
   Save: hero { gender: 'girl'|'boy'|null, outfits: [bought ids], worn: id|null } (see save.js). Ids this file does not
   know (a newer build) are kept as they are, never shown and never worn. Classic script: window.LE.outfit and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.outfit = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var GENDERS = Object.freeze(['girl', 'boy']);
  var DEFAULT_GENDER = 'girl'; // who she is until a choice is made (the pictures that existed first)
  var EXPLORER = 'explorer';

  function o(id, gender, name, price) { return Object.freeze({ id: id, gender: gender, name: name, price: price }); }
  // The prices are one table so a change is one line (總PM/Ryder decide them).
  var OUTFITS = Object.freeze([
    o('princess-a', 'girl', '公主服 A', 8), o('princess-b', 'girl', '公主服 B', 12),
    o('prince-a', 'boy', '王子服 A', 8), o('prince-b', 'boy', '王子服 B', 12)
  ]);
  var byId = Object.create(null);
  OUTFITS.forEach(function (c) { byId[c.id] = c; });

  function get(id) { return typeof id === 'string' && byId[id] ? byId[id] : null; }
  function isGender(g) { return GENDERS.indexOf(g) !== -1; }
  function allAvail() { return true; }
  function heroOf(state) { return state && state.hero ? state.hero : { gender: null, outfits: [], worn: null }; }
  function genderOf(state) { var g = heroOf(state).gender; return isGender(g) ? g : DEFAULT_GENDER; }
  function owns(state, id) { return heroOf(state).outfits.indexOf(id) !== -1; }
  function withHero(state, patch) {
    var h = heroOf(state);
    return Object.assign({}, state, { hero: { gender: patch.gender !== undefined ? patch.gender : h.gender, outfits: patch.outfits || h.outfits.slice(), worn: patch.worn !== undefined ? patch.worn : h.worn } });
  }

  // The set of pictures to draw now: the worn outfit when it is known, fits the character, is owned and is available;
  // else the plain explorer of the character; else (its pictures are missing too) the default girl.
  function currentSet(state, avail) {
    avail = avail || allAvail;
    var g = genderOf(state), w = heroOf(state).worn, c = get(w);
    if (c && c.gender === g && owns(state, w) && avail(w)) return w;
    if (avail(g)) return g;
    return DEFAULT_GENDER;
  }

  // Which character is really drawn (a boy whose pictures are missing is drawn as the default girl).
  function drawnGender(state, avail) {
    var g = genderOf(state);
    return (avail || allAvail)(g) ? g : DEFAULT_GENDER;
  }

  // Characters a child may be offered (both of their plain explorers have all pictures).
  function offered(avail) {
    avail = avail || allAvail;
    return GENDERS.filter(function (g) { return avail(g); });
  }

  // The choice screen shows only when nobody was chosen yet and there is a real choice (more than one character).
  function needsPick(state, avail) {
    return heroOf(state).gender === null && offered(avail).length > 1;
  }

  // Choose who she or he is. An outfit of the other character is kept in the wardrobe but not worn.
  // Returns { ok, action: 'chosen'|'none', state, reason: null|'unknown'|'unavailable' }.
  function chooseGender(state, g, avail) {
    if (!isGender(g)) return { ok: false, action: 'none', state: state, reason: 'unknown' };
    if (!(avail || allAvail)(g)) return { ok: false, action: 'none', state: state, reason: 'unavailable' };
    var h = heroOf(state), c = get(h.worn);
    if (h.gender === g) return { ok: true, action: 'none', state: state, reason: null };
    return { ok: true, action: 'chosen', reason: null, state: withHero(state, { gender: g, worn: c && c.gender !== g ? null : h.worn }) };
  }

  // The other character, when she may swap to it (both characters have all their pictures); null otherwise.
  // The wardrobe shows its "change explorer" button only for a character this returns.
  function otherGender(state, avail) {
    avail = avail || allAvail;
    var g = drawnGender(state, avail), other = GENDERS.filter(function (x) { return x !== g; })[0];
    return other && avail(other) ? other : null;
  }

  // What the wardrobe shows: the plain explorer, then the outfits of the character that are available.
  function shop(state, avail) {
    avail = avail || allAvail;
    var g = genderOf(state), cur = currentSet(state, avail), coins = state.coins;
    var list = [{ id: EXPLORER, set: g, name: '探險家', price: 0, owned: true, worn: cur === g || (cur === DEFAULT_GENDER && !avail(g)), affordable: true }];
    OUTFITS.forEach(function (c) {
      if (c.gender !== g || !avail(c.id)) return;
      var own = owns(state, c.id);
      list.push({ id: c.id, set: c.id, name: c.name, price: c.price, owned: own, worn: cur === c.id, affordable: own || coins >= c.price });
    });
    return list;
  }

  // The wardrobe is worth opening only when something can be bought or worn besides the plain explorer.
  function hasWardrobe(state, avail) { return shop(state, avail).length > 1; }

  // One tap in the wardrobe. Returns { ok, action, state, reason }.
  // action: 'bought' | 'worn' | 'removed' | 'none'; reason when ok is false: 'unknown' | 'wrong-gender' | 'unavailable' | 'insufficient'.
  function tap(state, id, avail) {
    avail = avail || allAvail;
    var h = heroOf(state);
    if (id === EXPLORER) {
      if (h.worn === null) return { ok: true, action: 'none', reason: null, state: state };
      return { ok: true, action: 'removed', reason: null, state: withHero(state, { worn: null }) };
    }
    var c = get(id);
    if (!c) return { ok: false, action: 'none', state: state, reason: 'unknown' };
    if (c.gender !== genderOf(state)) return { ok: false, action: 'none', state: state, reason: 'wrong-gender' };
    if (!avail(id)) return { ok: false, action: 'none', state: state, reason: 'unavailable' };
    if (h.worn === id && owns(state, id)) return { ok: true, action: 'removed', reason: null, state: withHero(state, { worn: null }) };
    if (owns(state, id)) return { ok: true, action: 'worn', reason: null, state: withHero(state, { worn: id }) };
    if (state.coins < c.price) return { ok: false, action: 'none', state: state, reason: 'insufficient' };
    // Coins and the outfit change in the same new state, so one save writes both.
    var next = withHero(state, { outfits: h.outfits.concat([id]), worn: id });
    next.coins = state.coins - c.price;
    return { ok: true, action: 'bought', reason: null, state: next };
  }

  function totalPrice(gender) {
    return OUTFITS.reduce(function (n, c) { return n + (gender === undefined || c.gender === gender ? c.price : 0); }, 0);
  }

  return {
    GENDERS: GENDERS, DEFAULT_GENDER: DEFAULT_GENDER, EXPLORER: EXPLORER, OUTFITS: OUTFITS,
    get: get, owns: owns, genderOf: genderOf, drawnGender: drawnGender, currentSet: currentSet, offered: offered,
    needsPick: needsPick, chooseGender: chooseGender, otherGender: otherGender, shop: shop, hasWardrobe: hasWardrobe, tap: tap, totalPrice: totalPrice
  };
});
