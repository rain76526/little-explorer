# Emoji audit: which pictures older devices cannot draw

Why this exists: a report showed empty boxes ("tofu") for the cards 蓋石頭 and 石頭變軟 in 種子口渴了 on Windows 10. Emoji
that are newer than the device's emoji font are drawn as an empty box. Rule from now on: **a picture is either an
old, widely drawn emoji (listed in `src/content/emoji-allowlist.js`, Emoji version 5.0 or older) or an inline SVG
(`src/content/glyphs.js`, token `svg:<name>`)**. A unit test refuses anything else.

## 1. What was replaced

| Where (task / level) | Card | Was | Now | Reason | Meaning clear? |
|---|---|---|---|---|---|
| 種子口渴了 L1 | 蓋石頭 | 🪨 (Emoji 13) | SVG grey stone | tofu | yes |
| 種子口渴了 L1 | 石頭變軟 | 🪨 (Emoji 13) | SVG stone with a water drop | tofu, must differ from 蓋石頭 | **fairly** (a stone with a drop; "soft" is not drawn) |
| 種子口渴了 L1 | 拿走泥土 | 🕳️ (black oval) | ⛏️ shovel (pick) | oval was not readable | **fairly** (digging tool, not "taking away"). Alternative: SVG empty flower pot |
| 種子口渴了 L1 | 種子跑走 | 🌰 (orange chestnut) | 🌰💨 seed plus wind | no "running away" | **fairly** (the wind carries the meaning). Alternative: 🐦 a bird taking it |
| 種子口渴了 L1, L4 | 泥土變濕 | 🟫 (Emoji 12) | SVG dark wet soil with a drop | tofu; a brown square is not "wet" | yes |
| 洗手小屋 L1–L4 | 搓肥皂 | 🧼 (Emoji 11) | SVG blue soap with bubbles | risky | yes |
| 洗手小屋 L1–L4 | 擦乾 | 🧻 (Emoji 11) | SVG towel | risky; toilet paper was also the wrong object | yes |
| 洗手小屋 L3 | 坐下 | 🪑 (Emoji 13) | SVG chair | tofu | yes |
| 小熊幫朋友 L1, L2 | 搶玩具 / 拿走玩具 / 玩具 | 🧸 (Emoji 11) | 🚂 toy train | risky | yes (a toy) |
| 小熊幫朋友 L1–L4, 種子口渴了 L3 | 找老師 / 找大人 | 🧑‍🏫 (Emoji 12.1) | 👩‍🏫 (Emoji 4) | newer person variant | yes |
| 小熊幫朋友 L3, L4 | 擦傷 / 擦傷的朋友 | 🩹 (Emoji 12) | 🤕 | tofu | **fairly** (a head bandage for a scrape) |
| 小熊幫朋友 L4 | 陪找不到媽媽的朋友 | 🫂 (Emoji 14) | 🤗 | tofu | yes |
| 水果商店 two levels (basket), 我的家 野餐桌 | 籃子 / 野餐桌 | 🧺 (Emoji 11) | SVG basket | risky | yes |
| 智慧森林 all levels | red, blue, yellow, green gems | 🔴🔵🟡🟢 (🟡🟢 are Emoji 12) | four SVG dots of one style | tofu for yellow and green; all four now match | yes |
| 我的家 | 木頭桌 | 🟫 | SVG wood table | tofu; a square is not a table | yes |
| 我的家 | 紅椅 / 藍椅 / 黃椅 | 🟥🟦🟨 (Emoji 11–12) | SVG chairs in three colours | tofu; squares are not chairs | yes |
| top bar, 我的家 prices | coins | 🪙 (Emoji 13) | 💰 | tofu | yes |
| browser tab | icon | 🧭 (Emoji 11) | ⭐ | risky | n/a |

Cards marked **fairly** are for Ryder to look at (the screenshots in the delivery show them). The words on the
cards were not changed.

## 2. What was kept

Everything else was already Emoji 5.0 or older and is listed in `src/content/emoji-allowlist.js` with the version
and the meaning (71 entries, including 🍎🍌🍃 fruit, 💧🌑🌧️ plant, the keycap numbers on the sorting steps, ⭐🌈☁️🌞🌙🌟 in
the home, and the speaker 🔈).

Watch list, still allowed but worth knowing: 👩‍🏫 is a joined sequence (woman + school). A very old renderer would
show two pictures (👩 🏫) instead of one; the card still reads. 🤝 🤚 🥖 are Emoji 3 (2016); 🤕 🤗 are Emoji 1.

## 3. Decisions that are not mine

- The sorting steps keep their number boxes (1️⃣ … 6️⃣). They are real order, not decoration. If the number boxes should
  go everywhere, say so; it is a small change (an SVG number or plain digits).
- The headings of the two-part questions (原因 👉 / 結果 ✨, 第一步 👣 / 第二步 🏁) are provisional, **待 Codex 過目**.

## 4. How new emoji are kept out

1. Unit test `tests/unit/emoji-allowlist.test.js`: every emoji in `src/` and `index.html` must be on the list; the list
   may only hold Emoji 5.0 or older; every `svg:` token used must be drawn in `glyphs.js`. Checked by hand: adding
   🪴 to the home or an unknown `svg:` name makes it fail.
2. Browser check `tests/browser/check-glyphs.js`: opens all 20 levels and the home, draws every emoji found on a
   canvas and compares it with the "missing glyph" box. This only judges the fonts of the machine it runs on.

**Not verified:** a real older Windows 10, iOS or Android device. The old fonts are only covered by the version limit
on the list, not by a test run on such a device. SVG appearance inside the Capacitor web view is also not verified.
