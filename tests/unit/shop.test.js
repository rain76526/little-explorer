'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buyFurniture, canBuy, PRICE, FURNITURE } = require('../../src/domain/shop.js');
const { isValidSave } = require('../../src/domain/save.js');

const withCoins = (coins, furniture = []) => ({ coins, stars: 0, records: [], furniture });

test('HOME-01: four items at 5 coins each, no duplicates', () => {
  assert.equal(PRICE, 5);
  assert.equal(FURNITURE.length, 4);
  assert.equal(new Set(FURNITURE).size, 4);
});

test('the bed keeps its emoji variation selector (matches existing saves)', () => {
  assert.ok(FURNITURE.includes('\u{1F6CF}️'));
});

test('T06: buying deducts 5 coins and adds the item', () => {
  const r = buyFurniture(withCoins(12), FURNITURE[0]);
  assert.equal(r.ok, true);
  assert.equal(r.state.coins, 7);
  assert.deepEqual(r.state.furniture, [FURNITURE[0]]);
  assert.equal(isValidSave(r.state), true);
});

test('exactly 5 coins can buy and leaves 0', () => {
  const r = buyFurniture(withCoins(5), FURNITURE[1]);
  assert.equal(r.ok, true);
  assert.equal(r.state.coins, 0);
});

test('T06: buying the same item again is refused, balance unchanged', () => {
  const owned = buyFurniture(withCoins(20), FURNITURE[0]).state;
  const again = buyFurniture(owned, FURNITURE[0]);
  assert.equal(again.ok, false);
  assert.equal(again.reason, 'owned');
  assert.equal(again.state.coins, 15);
  assert.deepEqual(again.state.furniture, [FURNITURE[0]]);
});

test('4 coins cannot buy; never a negative balance', () => {
  const r = buyFurniture(withCoins(4), FURNITURE[2]);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'insufficient');
  assert.equal(r.state.coins, 4);
});

test('does not mutate the input state', () => {
  const before = withCoins(10);
  buyFurniture(before, FURNITURE[0]);
  assert.deepEqual(before, withCoins(10));
});

test('canBuy matches the button enabled rule', () => {
  assert.equal(canBuy(withCoins(5), FURNITURE[0]), true);
  assert.equal(canBuy(withCoins(4), FURNITURE[0]), false);
  assert.equal(canBuy(withCoins(5, [FURNITURE[0]]), FURNITURE[0]), false);
});
