'use strict';
// 奶油's 39 sentences in the spoken, friendly way: the words on the screen are the words of the voice, character for character.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const VL = require('../../src/content/voice-lines.js');
const dir = path.join(__dirname, '../../src/content');
fs.readdirSync(dir).filter((f) => /^(voice-lines-|story-|levels-)/.test(f)).forEach((f) => { try { require(path.join(dir, f)); } catch (e) { /* a file the page loads later */ } });
require('../../src/content/ch1-instances.js');

const CREAM = [
  ['story.prologue.09.cream.scarf.1', '嘿，冒險家！我是奶油，我也是冒險家喔！'],
  ['story.prologue.09.cream.scarf.2', '我陪你一起去幫忙村民，好不好呀？'],
  ['story.prologue.09.cream.scarf.3', '來，這條紅圍巾送給你。戴好了，我們就出發囉！'],
  ['npc.games.intro', '哇，你來啦！這裡是小遊戲屋，我是奶油喔！'],
  ['npc.rabbit.m01.v.hint.idle.apple', '慢慢看喔，紅紅的蘋果就在這裡。'],
  ['npc.rabbit.m01.v.hint.kind.apple', '嗯……客人要的是紅蘋果喔。你看看桌上，哪些是紅蘋果呀？'],
  ['npc.rabbit.m01.v.hint.idle.banana', '慢慢看喔，黃黃的香蕉就在這裡。'],
  ['npc.rabbit.m01.v.hint.kind.banana', '嗯……客人要的是香蕉喔。你看看桌上，哪些是香蕉呀？'],
  ['npc.rabbit.m02.hint.idle', '我們一起看看籃子上的水果圖，好不好呀？'],
  ['npc.rabbit.m02.hint.kind', '啊，再看看籃子上的圖案嘛。不急喔，慢慢想。'],
  ['npc.rabbit.m02.v.hint.idle.cards', '我們一起看看籃子上的圖案，好不好呀？'],
  ['npc.rabbit.m02.v.hint.kind.cards', '啊，再看看籃子上的圖案嘛。不急喔，慢慢想。'],
  ['npc.rabbit.m03.hint.idle', '我們一起數數看架子上的水果，好不好呀？'],
  ['npc.rabbit.m03.hint.kind', '咦，還有哪裡是空的呀？紅蘋果要回到空的位置喔。'],
  ['npc.rabbit.m04.v.hint.idle', '我們一起數數看嘛，每一種各要幾個呀？'],
  ['npc.rabbit.m04.v.hint.kind.over', '咦，籃子裡好像太多了耶。多的可以拿出來喔。'],
  ['npc.rabbit.m04.v.hint.kind.short', '咦，籃子裡好像還不夠耶。少的再放進去就好啦。'],
  ['npc.fox.m01.hint.wrong', '慢慢看喔，紅色、藍色要輪流。那下一張，要換什麼顏色呀？'],
  ['npc.fox.m02.hint.wrong', '你先看看洞的兩邊嘛。哪一張卡，兩邊都接得起來呀？'],
  ['npc.fox.m03.hint.wrong', '看清楚圖案喔。它要回到哪一家的籃子呀？'],
  ['npc.fox.m04.hint.wrong', '你看，箭頭指著哪個方向呀？我們陪螢火蟲一起走嘛。'],
  ['npc.bear.c3m01.hint.wrong', '你看，手上還有泥土耶。哪一張圖，有泥土的情況我們該怎麼做呢？'],
  ['npc.bear.c3m02.hint.wrong', '沒關係啦，我們再聽一次。這是哪一個朋友的聲音呀？'],
  ['npc.bear.c3m03.hint.wrong', '想一想喔，哪一件事最先發生呀？'],
  ['npc.bear.c3m04.hint.wrong', '你看看天空嘛。太陽剛出來的時候，小火車在哪裡呀？'],
  ['npc.goat.c5m01.hint.wrong', '慢慢看喔，乾乾的土，小種子是不是想喝水呀？'],
  ['npc.goat.c5m02.hint.wrong', '想一想喔，哪一張最先發生呀？再一張一張往後排。'],
  ['npc.goat.c5m03.hint.wrong', '咦，這株植物哪裡不舒服呀？我們找找能幫助它的圖。'],
  ['npc.goat.c5m04.hint.wrong', '你看看今天的天氣嘛。出門要穿戴什麼，身體才不會不舒服呀？'],
  ['final.f2.entry.request.01', '霧絨不是想讓大家難過啦，她只是很想有人陪。'],
  ['final.f2.entry.request.02', '你幫我找兩張圖卡，好不好呀？一張說出霧絨的心情，一張陪她一起玩。'],
  ['final.f2.complete.01', '哇，你聽懂霧絨的心情了耶！'],
  ['final.f2.complete.02', '霧絨，我們一起玩嘛！也一起照顧智慧之樹，好不好呀？'],
  ['final.f3.hint.wrong', '看看每一顆寶石是什麼顏色呀？再把它放回一樣顏色的樹枝喔。'],
  ['final.f4.entry.problem.01', '你聽，忘記風還在樹葉間吹耶。'],
  ['final.f4.entry.request.01', '我們一起跟著節奏做嘛，讓它變成溫柔的彩虹風，好不好呀？'],
  ['final.f4.hint.wrong', '沒關係啦，先聽一遍喔。再跟著鼓、鈴鐺和拍手一起做。'],
  ['final.end.02', '我也學會了喔。想幫忙以前，要先問朋友想怎麼做，再陪朋友一起試。']
];

test('the sentences of 奶油 are said exactly', () => {
  assert.equal(CREAM.length, 38);   // (the 39th, final.f1.hint.wrong, comes with the new level 1 of the finale)
  CREAM.forEach(([id, text]) => assert.equal(VL.textOf(id), text, id));
});

test('the old fixed-question hints of the fruit shop say the same apple sentences as the changing ones', () => {
  assert.equal(VL.textOf('npc.rabbit.m01.hint.idle'), VL.textOf('npc.rabbit.m01.v.hint.idle.apple'));
  assert.equal(VL.textOf('npc.rabbit.m01.hint.kind'), VL.textOf('npc.rabbit.m01.v.hint.kind.apple'));
});

test('the opening scene of the scarf says the three sentences', () => {
  const O = require('../../src/content/story-opening.js');
  const a = O.ACTS.find((x) => x.id === 'story.prologue.09.cream.scarf');
  assert.deepEqual(a.lines, CREAM.slice(0, 3).map((r) => r[1]));
});
