/* Furniture purchase (HOME-01). Pure: returns a new state, never mutates the input. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.shop = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var PRICE = 5;
  // Same four items as V0.1 (potted plant, bed, teddy bear, chair), written as escapes
  // so the exact code points (bed has U+FE0F) cannot be altered by an editor.
  var FURNITURE = ['\u{1FAB4}', '\u{1F6CF}️', '\u{1F9F8}', '\u{1FA91}'];

  function canBuy(state, item) {
    return state.coins >= PRICE && state.furniture.indexOf(item) === -1;
  }

  // Returns { ok, state, reason }. reason: 'owned' | 'insufficient' (when ok is false).
  function buyFurniture(state, item) {
    if (state.furniture.indexOf(item) !== -1) return { ok: false, state: state, reason: 'owned' };
    if (state.coins < PRICE) return { ok: false, state: state, reason: 'insufficient' };
    return {
      ok: true,
      reason: null,
      state: Object.assign({}, state, {
        coins: state.coins - PRICE,
        furniture: state.furniture.concat([item])
      })
    };
  }

  return { PRICE: PRICE, FURNITURE: FURNITURE, canBuy: canBuy, buyFurniture: buyFurniture };
});
