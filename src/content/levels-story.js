/* Level content: the three story tasks, levels 1 to 4 each (LEVEL-SPEC-20.md sections 2.3 to 2.5).
   First written from one table together with the story block of voice-lines.js; the unit tests check that every
   voice id used here exists there. Content only: the rules live in src/game/round.js.
   Sorting levels use one slot per position (answer = sequence); matching levels use one slot per situation
   (answer = match); two-question levels have two slots that each accept their own group of candidates.
   Classic script: window.LE.levelsStory and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.levelsStory = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var LEVELS = [
    {
      "levelId": "story.sequence.wash-hands.L1",
      "title": "洗手小屋",
      "unit": "張",
      "prompt": "小熊要吃點心。請排出洗手的四個步驟，排好了就按綠色的勾勾。",
      "items": [
        {
          "id": "water",
          "kind": "water",
          "glyph": "🚰",
          "label": "開水",
          "voice": "item.story.01"
        },
        {
          "id": "soap",
          "kind": "soap",
          "glyph": "svg:soap",
          "label": "搓肥皂",
          "voice": "item.story.02"
        },
        {
          "id": "rinse",
          "kind": "rinse",
          "glyph": "💦",
          "label": "沖乾淨",
          "voice": "item.story.03"
        },
        {
          "id": "dry",
          "kind": "dry",
          "glyph": "svg:towel",
          "label": "擦乾",
          "voice": "item.story.04"
        }
      ],
      "slots": [
        {
          "id": "step-1",
          "capacity": 1,
          "min": 1,
          "glyph": "1️⃣",
          "caption": "第 1 步"
        },
        {
          "id": "step-2",
          "capacity": 1,
          "min": 1,
          "glyph": "2️⃣",
          "caption": "第 2 步"
        },
        {
          "id": "step-3",
          "capacity": 1,
          "min": 1,
          "glyph": "3️⃣",
          "caption": "第 3 步"
        },
        {
          "id": "step-4",
          "capacity": 1,
          "min": 1,
          "glyph": "4️⃣",
          "caption": "第 4 步"
        }
      ],
      "answer": [
        {
          "type": "sequence",
          "slots": [
            "step-1",
            "step-2",
            "step-3",
            "step-4"
          ],
          "expect": [
            "water",
            "soap",
            "rinse",
            "dry"
          ]
        }
      ],
      "voice": {
        "instruction": "story.sequence.wash-hands.L1.instruction",
        "complete": "common.complete-choice",
        "correct": "story.sequence.wash-hands.L1.correct",
        "hints": [
          "story.sequence.wash-hands.L1.hint.1",
          "story.sequence.wash-hands.L1.hint.2"
        ]
      }
    },
    {
      "levelId": "story.sequence.wash-hands.L2",
      "title": "洗手小屋",
      "unit": "張",
      "prompt": "這次有五個步驟：捲袖子、弄濕手、搓泡泡、沖乾淨、擦乾，請排好。",
      "items": [
        {
          "id": "sleeve",
          "kind": "sleeve",
          "glyph": "👕",
          "label": "捲袖子",
          "voice": "item.story.05"
        },
        {
          "id": "wet",
          "kind": "wet",
          "glyph": "🙌",
          "label": "弄濕雙手",
          "voice": "item.story.06"
        },
        {
          "id": "soap",
          "kind": "soap",
          "glyph": "svg:soap",
          "label": "搓肥皂",
          "voice": "item.story.02"
        },
        {
          "id": "rinse",
          "kind": "rinse",
          "glyph": "💦",
          "label": "沖乾淨",
          "voice": "item.story.03"
        },
        {
          "id": "dry",
          "kind": "dry",
          "glyph": "svg:towel",
          "label": "擦乾",
          "voice": "item.story.04"
        }
      ],
      "slots": [
        {
          "id": "step-1",
          "capacity": 1,
          "min": 1,
          "glyph": "1️⃣",
          "caption": "第 1 步"
        },
        {
          "id": "step-2",
          "capacity": 1,
          "min": 1,
          "glyph": "2️⃣",
          "caption": "第 2 步"
        },
        {
          "id": "step-3",
          "capacity": 1,
          "min": 1,
          "glyph": "3️⃣",
          "caption": "第 3 步"
        },
        {
          "id": "step-4",
          "capacity": 1,
          "min": 1,
          "glyph": "4️⃣",
          "caption": "第 4 步"
        },
        {
          "id": "step-5",
          "capacity": 1,
          "min": 1,
          "glyph": "5️⃣",
          "caption": "第 5 步"
        }
      ],
      "answer": [
        {
          "type": "sequence",
          "slots": [
            "step-1",
            "step-2",
            "step-3",
            "step-4",
            "step-5"
          ],
          "expect": [
            "sleeve",
            "wet",
            "soap",
            "rinse",
            "dry"
          ]
        }
      ],
      "voice": {
        "instruction": "story.sequence.wash-hands.L2.instruction",
        "complete": "common.complete-choice",
        "correct": "story.sequence.wash-hands.L2.correct",
        "hints": [
          "story.sequence.wash-hands.L2.hint.1",
          "story.sequence.wash-hands.L2.hint.2"
        ]
      }
    },
    {
      "levelId": "story.sequence.wash-hands.L3",
      "title": "洗手小屋",
      "unit": "張",
      "prompt": "先從圖裡選出洗手的四張，再排好順序。",
      "items": [
        {
          "id": "water",
          "kind": "water",
          "glyph": "🚰",
          "label": "開水",
          "voice": "item.story.01"
        },
        {
          "id": "soap",
          "kind": "soap",
          "glyph": "svg:soap",
          "label": "搓肥皂",
          "voice": "item.story.02"
        },
        {
          "id": "rinse",
          "kind": "rinse",
          "glyph": "💦",
          "label": "沖乾淨",
          "voice": "item.story.03"
        },
        {
          "id": "dry",
          "kind": "dry",
          "glyph": "svg:towel",
          "label": "擦乾",
          "voice": "item.story.04"
        },
        {
          "id": "bread",
          "kind": "bread",
          "glyph": "🥖",
          "label": "拿麵包",
          "voice": "item.story.07"
        },
        {
          "id": "sit",
          "kind": "sit",
          "glyph": "svg:chair",
          "label": "坐下",
          "voice": "item.story.08"
        }
      ],
      "slots": [
        {
          "id": "step-1",
          "capacity": 1,
          "min": 1,
          "glyph": "1️⃣",
          "caption": "第 1 步"
        },
        {
          "id": "step-2",
          "capacity": 1,
          "min": 1,
          "glyph": "2️⃣",
          "caption": "第 2 步"
        },
        {
          "id": "step-3",
          "capacity": 1,
          "min": 1,
          "glyph": "3️⃣",
          "caption": "第 3 步"
        },
        {
          "id": "step-4",
          "capacity": 1,
          "min": 1,
          "glyph": "4️⃣",
          "caption": "第 4 步"
        }
      ],
      "answer": [
        {
          "type": "sequence",
          "slots": [
            "step-1",
            "step-2",
            "step-3",
            "step-4"
          ],
          "expect": [
            "water",
            "soap",
            "rinse",
            "dry"
          ]
        }
      ],
      "voice": {
        "instruction": "story.sequence.wash-hands.L3.instruction",
        "complete": "common.complete-choice",
        "correct": "story.sequence.wash-hands.L3.correct",
        "hints": [
          "story.sequence.wash-hands.L3.hint.1",
          "story.sequence.wash-hands.L3.hint.2"
        ]
      }
    },
    {
      "levelId": "story.sequence.wash-hands.L4",
      "title": "洗手小屋",
      "unit": "張",
      "prompt": "請示範給弟弟看：捲袖子、開水、搓肥皂、沖洗、關水、擦乾。",
      "items": [
        {
          "id": "sleeve",
          "kind": "sleeve",
          "glyph": "👕",
          "label": "捲袖子",
          "voice": "item.story.05"
        },
        {
          "id": "water",
          "kind": "water",
          "glyph": "🚰",
          "label": "開水",
          "voice": "item.story.01"
        },
        {
          "id": "soap",
          "kind": "soap",
          "glyph": "svg:soap",
          "label": "搓肥皂",
          "voice": "item.story.02"
        },
        {
          "id": "rinse2",
          "kind": "rinse2",
          "glyph": "🚿",
          "label": "沖洗",
          "voice": "item.story.09"
        },
        {
          "id": "off",
          "kind": "off",
          "glyph": "🚱",
          "label": "關水",
          "voice": "item.story.10"
        },
        {
          "id": "dry",
          "kind": "dry",
          "glyph": "svg:towel",
          "label": "擦乾",
          "voice": "item.story.04"
        }
      ],
      "slots": [
        {
          "id": "step-1",
          "capacity": 1,
          "min": 1,
          "glyph": "1️⃣",
          "caption": "第 1 步"
        },
        {
          "id": "step-2",
          "capacity": 1,
          "min": 1,
          "glyph": "2️⃣",
          "caption": "第 2 步"
        },
        {
          "id": "step-3",
          "capacity": 1,
          "min": 1,
          "glyph": "3️⃣",
          "caption": "第 3 步"
        },
        {
          "id": "step-4",
          "capacity": 1,
          "min": 1,
          "glyph": "4️⃣",
          "caption": "第 4 步"
        },
        {
          "id": "step-5",
          "capacity": 1,
          "min": 1,
          "glyph": "5️⃣",
          "caption": "第 5 步"
        },
        {
          "id": "step-6",
          "capacity": 1,
          "min": 1,
          "glyph": "6️⃣",
          "caption": "第 6 步"
        }
      ],
      "answer": [
        {
          "type": "sequence",
          "slots": [
            "step-1",
            "step-2",
            "step-3",
            "step-4",
            "step-5",
            "step-6"
          ],
          "expect": [
            "sleeve",
            "water",
            "soap",
            "rinse2",
            "off",
            "dry"
          ]
        }
      ],
      "voice": {
        "instruction": "story.sequence.wash-hands.L4.instruction",
        "complete": "common.complete-choice",
        "correct": "story.sequence.wash-hands.L4.correct",
        "hints": [
          "story.sequence.wash-hands.L4.hint.1",
          "story.sequence.wash-hands.L4.hint.2"
        ]
      }
    },
    {
      "levelId": "story.social.help-friend.L1",
      "title": "朋友跌倒了",
      "unit": "個",
      "prompt": "朋友跌倒了，第一步你會怎麼做？關心朋友後，下一步怎麼做？",
      "items": [
        {
          "id": "s1-laugh",
          "kind": "s1-laugh",
          "glyph": "😆",
          "label": "笑他",
          "voice": "item.story.11",
          "group": "first"
        },
        {
          "id": "s1-run",
          "kind": "s1-run",
          "glyph": "🏃",
          "label": "跑走",
          "voice": "item.story.12",
          "group": "first"
        },
        {
          "id": "s1-ask",
          "kind": "s1-ask",
          "glyph": "💬",
          "label": "問他還好嗎",
          "voice": "item.story.13",
          "group": "first"
        },
        {
          "id": "s1-grab",
          "kind": "s1-grab",
          "glyph": "🚂",
          "label": "搶玩具",
          "voice": "item.story.14",
          "group": "first"
        },
        {
          "id": "s2-teacher",
          "kind": "s2-teacher",
          "glyph": "👩‍🏫",
          "label": "找老師",
          "voice": "item.story.15",
          "group": "second"
        },
        {
          "id": "s2-laugh",
          "kind": "s2-laugh",
          "glyph": "😆",
          "label": "笑他",
          "voice": "item.story.11",
          "group": "second"
        },
        {
          "id": "s2-far",
          "kind": "s2-far",
          "glyph": "💨",
          "label": "跑遠",
          "voice": "item.story.16",
          "group": "second"
        },
        {
          "id": "s2-take",
          "kind": "s2-take",
          "glyph": "🚂",
          "label": "拿走玩具",
          "voice": "item.story.17",
          "group": "second"
        }
      ],
      "slots": [
        {
          "id": "first",
          "capacity": 1,
          "min": 1,
          "accepts": [
            "first"
          ],
          "label": "第一步的答案"
        },
        {
          "id": "second",
          "capacity": 1,
          "min": 1,
          "accepts": [
            "second"
          ],
          "label": "第二步的答案"
        }
      ],
      "answer": [
        {
          "type": "one-of",
          "slot": "first",
          "kinds": [
            "s1-ask"
          ]
        },
        {
          "type": "one-of",
          "slot": "second",
          "kinds": [
            "s2-teacher"
          ]
        }
      ],
      "groups": [
        {
          "id": "first",
          "glyph": "👣",
          "label": "第一步"
        },
        {
          "id": "second",
          "glyph": "🏁",
          "label": "第二步"
        }
      ],
      "voice": {
        "instruction": [
          "story.social.help-friend.L1.instruction",
          "story.social.help-friend.L1.instruction.2"
        ],
        "complete": "story.social.help-friend.L1.complete",
        "correct": "story.social.help-friend.L1.correct",
        "hints": [
          "story.social.help-friend.L1.hint.1",
          "story.social.help-friend.L1.hint.2"
        ]
      }
    },
    {
      "levelId": "story.social.help-friend.L2",
      "title": "朋友膝蓋痛",
      "unit": "張",
      "prompt": "朋友說膝蓋痛，請排出兩個幫忙步驟。",
      "items": [
        {
          "id": "ask",
          "kind": "ask",
          "glyph": "💬",
          "label": "問他還好嗎",
          "voice": "item.story.13"
        },
        {
          "id": "adult",
          "kind": "adult",
          "glyph": "👩‍🏫",
          "label": "找大人幫忙",
          "voice": "item.story.18"
        },
        {
          "id": "laugh",
          "kind": "laugh",
          "glyph": "😆",
          "label": "笑他",
          "voice": "item.story.11"
        },
        {
          "id": "pull",
          "kind": "pull",
          "glyph": "💪",
          "label": "自己用力拉起來",
          "voice": "item.story.19"
        },
        {
          "id": "take",
          "kind": "take",
          "glyph": "🚂",
          "label": "拿走玩具",
          "voice": "item.story.17"
        },
        {
          "id": "ignore",
          "kind": "ignore",
          "glyph": "🙈",
          "label": "裝作沒看到",
          "voice": "item.story.20"
        }
      ],
      "slots": [
        {
          "id": "step-1",
          "capacity": 1,
          "min": 1,
          "glyph": "1️⃣",
          "caption": "第 1 步"
        },
        {
          "id": "step-2",
          "capacity": 1,
          "min": 1,
          "glyph": "2️⃣",
          "caption": "第 2 步"
        }
      ],
      "answer": [
        {
          "type": "sequence",
          "slots": [
            "step-1",
            "step-2"
          ],
          "expect": [
            "ask",
            "adult"
          ]
        }
      ],
      "voice": {
        "instruction": "story.social.help-friend.L2.instruction",
        "complete": "common.complete-choice",
        "correct": "story.social.help-friend.L2.correct",
        "hints": [
          "story.social.help-friend.L2.hint.1",
          "story.social.help-friend.L2.hint.2"
        ]
      }
    },
    {
      "levelId": "story.social.help-friend.L3",
      "title": "看情況幫忙",
      "unit": "個",
      "prompt": "把適合的幫忙方法放到每張情境旁。",
      "items": [
        {
          "id": "hello",
          "kind": "hello",
          "glyph": "💬",
          "label": "問候",
          "voice": "item.story.21"
        },
        {
          "id": "findadult",
          "kind": "findadult",
          "glyph": "👩‍🏫",
          "label": "找大人",
          "voice": "item.story.22"
        },
        {
          "id": "standup",
          "kind": "standup",
          "glyph": "🤝",
          "label": "陪他站起來",
          "voice": "item.story.23"
        },
        {
          "id": "runaway",
          "kind": "runaway",
          "glyph": "🏃",
          "label": "跑走",
          "voice": "item.story.12"
        }
      ],
      "slots": [
        {
          "id": "cry",
          "capacity": 1,
          "min": 1,
          "glyph": "😢",
          "caption": "哭哭"
        },
        {
          "id": "scrape",
          "capacity": 1,
          "min": 1,
          "glyph": "🤕",
          "caption": "擦傷"
        },
        {
          "id": "fine",
          "capacity": 1,
          "min": 1,
          "glyph": "🙂",
          "caption": "沒事"
        }
      ],
      "answer": [
        {
          "type": "match",
          "pairs": [
            {
              "slot": "cry",
              "kind": "hello"
            },
            {
              "slot": "scrape",
              "kind": "findadult"
            },
            {
              "slot": "fine",
              "kind": "standup"
            }
          ]
        }
      ],
      "voice": {
        "instruction": "story.social.help-friend.L3.instruction",
        "complete": "common.complete-choice",
        "correct": "story.social.help-friend.L3.correct",
        "hints": [
          "story.social.help-friend.L3.hint.1",
          "story.social.help-friend.L3.hint.2"
        ]
      }
    },
    {
      "levelId": "story.social.help-friend.L4",
      "title": "兩位朋友",
      "unit": "張",
      "prompt": "兩位朋友都需要幫忙，請分別排好兩個步驟。",
      "items": [
        {
          "id": "care-a",
          "kind": "care-a",
          "glyph": "💬",
          "label": "關心擦傷的朋友",
          "voice": "item.story.24"
        },
        {
          "id": "teacher-a",
          "kind": "teacher-a",
          "glyph": "👩‍🏫",
          "label": "找老師（擦傷）",
          "voice": "item.story.25"
        },
        {
          "id": "stay-b",
          "kind": "stay-b",
          "glyph": "🤗",
          "label": "陪找不到媽媽的朋友留在原地",
          "voice": "item.story.26"
        },
        {
          "id": "teacher-b",
          "kind": "teacher-b",
          "glyph": "👩‍🏫",
          "label": "找老師（找家人）",
          "voice": "item.story.27"
        }
      ],
      "slots": [
        {
          "id": "a1",
          "capacity": 1,
          "min": 1,
          "glyph": "1️⃣"
        },
        {
          "id": "a2",
          "capacity": 1,
          "min": 1,
          "glyph": "2️⃣"
        },
        {
          "id": "b1",
          "capacity": 1,
          "min": 1,
          "glyph": "1️⃣"
        },
        {
          "id": "b2",
          "capacity": 1,
          "min": 1,
          "glyph": "2️⃣"
        }
      ],
      "answer": [
        {
          "type": "match",
          "pairs": [
            {
              "slot": "a1",
              "kind": "care-a"
            },
            {
              "slot": "a2",
              "kind": "teacher-a"
            },
            {
              "slot": "b1",
              "kind": "stay-b"
            },
            {
              "slot": "b2",
              "kind": "teacher-b"
            }
          ]
        }
      ],
      "layout": [
        {
          "label": "擦傷的朋友",
          "glyph": "🤕",
          "slots": [
            "a1",
            "a2"
          ]
        },
        {
          "label": "找不到媽媽的朋友",
          "glyph": "😭",
          "slots": [
            "b1",
            "b2"
          ]
        }
      ],
      "voice": {
        "instruction": "story.social.help-friend.L4.instruction",
        "complete": "common.complete-choice",
        "correct": "story.social.help-friend.L4.correct",
        "hints": [
          "story.social.help-friend.L4.hint.1",
          "story.social.help-friend.L4.hint.2"
        ]
      }
    },
    {
      "levelId": "story.cause-effect.grow-plant.L1",
      "title": "種子口渴了",
      "unit": "個",
      "prompt": "種子口渴了，你會幫它做什麼？澆水後，哪個變化會先發生？",
      "items": [
        {
          "id": "g1-water",
          "kind": "g1-water",
          "glyph": "💧",
          "label": "澆水",
          "voice": "item.story.28",
          "group": "first"
        },
        {
          "id": "g1-stone",
          "kind": "g1-stone",
          "glyph": "svg:stone",
          "label": "蓋石頭",
          "voice": "item.story.29",
          "group": "first"
        },
        {
          "id": "g1-dark",
          "kind": "g1-dark",
          "glyph": "🌑",
          "label": "關燈",
          "voice": "item.story.30",
          "group": "first"
        },
        {
          "id": "g1-soil",
          "kind": "g1-soil",
          "glyph": "⛏️",
          "label": "拿走泥土",
          "voice": "item.story.31",
          "group": "first"
        },
        {
          "id": "g2-wet",
          "kind": "g2-wet",
          "glyph": "svg:wet-soil",
          "label": "泥土變濕",
          "voice": "item.story.32",
          "group": "second"
        },
        {
          "id": "g2-stonesoft",
          "kind": "g2-stonesoft",
          "glyph": "svg:stone-wet",
          "label": "石頭變軟",
          "voice": "item.story.33",
          "group": "second"
        },
        {
          "id": "g2-rain",
          "kind": "g2-rain",
          "glyph": "🌧️",
          "label": "太陽下雨",
          "voice": "item.story.34",
          "group": "second"
        },
        {
          "id": "g2-gone",
          "kind": "g2-gone",
          "glyph": "🌰💨",
          "label": "種子跑走",
          "voice": "item.story.35",
          "group": "second"
        }
      ],
      "slots": [
        {
          "id": "first",
          "capacity": 1,
          "min": 1,
          "accepts": [
            "first"
          ],
          "label": "原因的答案"
        },
        {
          "id": "second",
          "capacity": 1,
          "min": 1,
          "accepts": [
            "second"
          ],
          "label": "結果的答案"
        }
      ],
      "answer": [
        {
          "type": "one-of",
          "slot": "first",
          "kinds": [
            "g1-water"
          ]
        },
        {
          "type": "one-of",
          "slot": "second",
          "kinds": [
            "g2-wet"
          ]
        }
      ],
      "groups": [
        {
          "id": "first",
          "glyph": "👉",
          "label": "原因"
        },
        {
          "id": "second",
          "glyph": "✨",
          "label": "結果"
        }
      ],
      "voice": {
        "instruction": [
          "story.cause-effect.grow-plant.L1.instruction",
          "story.cause-effect.grow-plant.L1.instruction.2"
        ],
        "complete": "story.cause-effect.grow-plant.L1.complete",
        "correct": "story.cause-effect.grow-plant.L1.correct",
        "hints": [
          "story.cause-effect.grow-plant.L1.hint.1",
          "story.cause-effect.grow-plant.L1.hint.2"
        ]
      }
    },
    {
      "levelId": "story.cause-effect.grow-plant.L2",
      "title": "種子要發芽",
      "unit": "張",
      "prompt": "請排出種子發芽的三個步驟。",
      "items": [
        {
          "id": "soil",
          "kind": "soil",
          "glyph": "🌱",
          "label": "放進泥土",
          "voice": "item.story.36"
        },
        {
          "id": "g-water",
          "kind": "g-water",
          "glyph": "💧",
          "label": "澆水",
          "voice": "item.story.28"
        },
        {
          "id": "sprout",
          "kind": "sprout",
          "glyph": "🌿",
          "label": "發芽",
          "voice": "item.story.37"
        },
        {
          "id": "remove",
          "kind": "remove",
          "glyph": "🤚",
          "label": "拿走種子",
          "voice": "item.story.38"
        }
      ],
      "slots": [
        {
          "id": "step-1",
          "capacity": 1,
          "min": 1,
          "glyph": "1️⃣",
          "caption": "第 1 步"
        },
        {
          "id": "step-2",
          "capacity": 1,
          "min": 1,
          "glyph": "2️⃣",
          "caption": "第 2 步"
        },
        {
          "id": "step-3",
          "capacity": 1,
          "min": 1,
          "glyph": "3️⃣",
          "caption": "第 3 步"
        }
      ],
      "answer": [
        {
          "type": "sequence",
          "slots": [
            "step-1",
            "step-2",
            "step-3"
          ],
          "expect": [
            "soil",
            "g-water",
            "sprout"
          ]
        }
      ],
      "voice": {
        "instruction": "story.cause-effect.grow-plant.L2.instruction",
        "complete": "common.complete-choice",
        "correct": "story.cause-effect.grow-plant.L2.correct",
        "hints": [
          "story.cause-effect.grow-plant.L2.hint.1",
          "story.cause-effect.grow-plant.L2.hint.2"
        ]
      }
    },
    {
      "levelId": "story.cause-effect.grow-plant.L3",
      "title": "葉子垂下來",
      "unit": "個",
      "prompt": "把每個植物問題配上適合的幫忙方法。",
      "items": [
        {
          "id": "g-water",
          "kind": "g-water",
          "glyph": "💧",
          "label": "澆水",
          "voice": "item.story.28"
        },
        {
          "id": "sun",
          "kind": "sun",
          "glyph": "☀️",
          "label": "移到陽光",
          "voice": "item.story.39"
        },
        {
          "id": "g3-adult",
          "kind": "g3-adult",
          "glyph": "👩‍🏫",
          "label": "找大人",
          "voice": "item.story.22"
        },
        {
          "id": "pull2",
          "kind": "pull2",
          "glyph": "🤚",
          "label": "拔出種子",
          "voice": "item.story.40"
        }
      ],
      "slots": [
        {
          "id": "dry",
          "capacity": 1,
          "min": 1,
          "glyph": "🏜️",
          "caption": "土乾了"
        },
        {
          "id": "dark",
          "capacity": 1,
          "min": 1,
          "glyph": "🌑",
          "caption": "放在黑暗處"
        },
        {
          "id": "bug",
          "capacity": 1,
          "min": 1,
          "glyph": "🐛",
          "caption": "葉子有蟲"
        }
      ],
      "answer": [
        {
          "type": "match",
          "pairs": [
            {
              "slot": "dry",
              "kind": "g-water"
            },
            {
              "slot": "dark",
              "kind": "sun"
            },
            {
              "slot": "bug",
              "kind": "g3-adult"
            }
          ]
        }
      ],
      "voice": {
        "instruction": "story.cause-effect.grow-plant.L3.instruction",
        "complete": "common.complete-choice",
        "correct": "story.cause-effect.grow-plant.L3.correct",
        "hints": [
          "story.cause-effect.grow-plant.L3.hint.1",
          "story.cause-effect.grow-plant.L3.hint.2"
        ]
      }
    },
    {
      "levelId": "story.cause-effect.grow-plant.L4",
      "title": "種子變成花",
      "unit": "張",
      "prompt": "請排出種子變成花的五個步驟。",
      "items": [
        {
          "id": "seedin",
          "kind": "seedin",
          "glyph": "🌰",
          "label": "種子入土",
          "voice": "item.story.41"
        },
        {
          "id": "g-water",
          "kind": "g-water",
          "glyph": "💧",
          "label": "澆水",
          "voice": "item.story.28"
        },
        {
          "id": "wetsoil",
          "kind": "wetsoil",
          "glyph": "svg:wet-soil",
          "label": "泥土變濕",
          "voice": "item.story.32"
        },
        {
          "id": "sprout",
          "kind": "sprout",
          "glyph": "🌿",
          "label": "發芽",
          "voice": "item.story.37"
        },
        {
          "id": "bloom",
          "kind": "bloom",
          "glyph": "🌸",
          "label": "長葉開花",
          "voice": "item.story.42"
        },
        {
          "id": "pull2",
          "kind": "pull2",
          "glyph": "🤚",
          "label": "拔出種子",
          "voice": "item.story.40"
        }
      ],
      "slots": [
        {
          "id": "step-1",
          "capacity": 1,
          "min": 1,
          "glyph": "1️⃣",
          "caption": "第 1 步"
        },
        {
          "id": "step-2",
          "capacity": 1,
          "min": 1,
          "glyph": "2️⃣",
          "caption": "第 2 步"
        },
        {
          "id": "step-3",
          "capacity": 1,
          "min": 1,
          "glyph": "3️⃣",
          "caption": "第 3 步"
        },
        {
          "id": "step-4",
          "capacity": 1,
          "min": 1,
          "glyph": "4️⃣",
          "caption": "第 4 步"
        },
        {
          "id": "step-5",
          "capacity": 1,
          "min": 1,
          "glyph": "5️⃣",
          "caption": "第 5 步"
        }
      ],
      "answer": [
        {
          "type": "sequence",
          "slots": [
            "step-1",
            "step-2",
            "step-3",
            "step-4",
            "step-5"
          ],
          "expect": [
            "seedin",
            "g-water",
            "wetsoil",
            "sprout",
            "bloom"
          ]
        }
      ],
      "voice": {
        "instruction": "story.cause-effect.grow-plant.L4.instruction",
        "complete": "common.complete-choice",
        "correct": "story.cause-effect.grow-plant.L4.correct",
        "hints": [
          "story.cause-effect.grow-plant.L4.hint.1",
          "story.cause-effect.grow-plant.L4.hint.2"
        ]
      }
    }
  ];

  // A story card is a sentence ("問他還好嗎"): hearing the card read is its content for a child who cannot read yet, not the name of a
  // picture, so a touched card still says itself (the round engine says item voices only on a level with speakItems).
  LEVELS.forEach(function (l) { l.speakItems = true; });

  return { LEVELS: LEVELS };
});
