# Puzzle mini-game: real jigsaw pieces (design, approved; being built)

Asked for: (1) the empty places show no pale picture (`.pz-ghost` goes), only empty outlines; (2) pieces are real jigsaw shapes (tab and blank, two neighbours fit), the tabs random at every play; (3) the complete picture shows only while an eye button is held.

## What there is now (read from the code)
- `src/minigame/puzzle/shape.js`: `look({w,h,col,row,cols,rows,placed})` returns `{radius, seam, clip}`; only the `cloth` shape exists. The file was written so a knob shape can replace it ("a piece with knobs (a jigsaw edge) can replace the cloth patch later").
- `model.js`: `start(cols, rows, rng)` has the shuffle only; piece k belongs in cell k. `place()` checks `piece === cell`, nothing else.
- `layout.js`: the board is 4:3, `plan()` gives `cellW x cellH`, the tray is the same grid again, a piece is the size of its cell, `MIN = 44` px on the smaller side, else `wide` (the whole stage is used).
- `puzzle-ui.js renderPlay`: the board has the picture as background under `.pz-ghost` (a 0.8 cream veil, gone when `.complete`). A piece is a `button.pz-piece`, cell-sized, `border-radius` + `box-shadow` seam + background cut. A drop is decided in `onUp` from the centre of the piece: `col = floor(cx / cellW)`.
- No eye button, no eye icon in the art folder.

## 1. Files and what changes
| file | change |
|---|---|
| `puzzle/model.js` | `start()` also makes `edges` (below) from the same `rng`, so every new game has new knobs; `place()` and the shuffle are untouched. |
| `puzzle/shape.js` | new shape `jigsaw` (made the current one); `look(info)` gets `info.edges = {t,r,b,l}` (each 0 flat, +1 tab, -1 blank) and returns `{radius:0, seam:'', clip:'path(...)', pad:n, edgesPx}`; `cloth` stays registered (the unit test of the replaceable shape keeps working). |
| `ui/puzzle-ui.js` | pieces become a wrapper + face (below); the board's picture moves to a `.pz-peek` layer; the eye button in the nav row; drag/drop code reads the piece's core position, not its box. About +60 lines. |
| `ui/puzzle.css` | remove `.pz-ghost`; add `.pz-face`, `.pz-peek`, the eye button, the tray scale; the `complete` rule shows the peek layer. |
| `puzzle/layout.js` | `MIN` for the core of a piece 44 -> 52 (reason in 4); nothing else. |
| art | none new: the eye is the existing glyph `svg:look-eye` (`LE.glyphs.html('svg:look-eye')`, the one the "look again" button of chapter 2 level 4 uses). |
| tests | `tests/unit/puzzle.test.js` (edges, shape path), `tests/browser/check-puzzle.js` (hold the eye, tab hit, tray overlap), see 5. |

## 2. How the edges and the shape are made
- `edges`: for every inner border between two neighbours one number, `+1` (the first piece, left or upper, has the tab) or `-1` (its neighbour has the tab), chosen by `rng() < .5`. Stored as `h[row][col]` (border between `(col,row)` and `(col+1,row)`) and `v[row][col]` (between `(col,row)` and `(col,row+1)`). The piece at `(c,r)` reads: right = `h[r][c]`, left = `-h[r][c-1]`, bottom = `v[r][c]`, top = `-v[r-1][c]`; the outer border is 0. Two neighbours fit by construction (one number, opposite signs). Unit test: for every inner border the two sides sum to 0 and the outer sides are 0, for 4, 6, 9, 12 pieces, and a different seed gives a different `edges`.
- The tab: a classic rounded knob in the middle third of the side, depth `d = 0.20 * min(cellW, cellH)`, neck 0.16 of the side, head diameter 0.26. `shape.js` writes the outline as an SVG path (cubic Béziers) in px of the piece box and returns it as `clip: path("...")`.
- A piece's box = the cell plus `pad = ceil(d)` on all four sides (a tab can stand out on any side); the picture is cut with the same offset (`layout.cut` plus `pad`), so a tab shows the picture of the neighbour's ground and the seam is invisible when the neighbour is in.
- The white stitched seam: `box-shadow` does not follow a `clip-path`. Structure: `button.pz-piece` (box, `filter: drop-shadow(0 0 0 1.5px #fff) drop-shadow(0 1px 1px rgba(120,90,50,.45))`, gets the touch) > `span.pz-face` (the clip and the picture). A filter on the parent follows the clipped child, so the seam goes round the knobs too.
- Reduced work for the page: the outline of 12 pieces is 12 short strings, made once per game and per resize.

## 3. Hit and snap when a tab leaves its cell
- The piece's position is kept as the position of its **core** (the cell-sized part); the box is drawn at `core - pad`. `_home`, `placed` and the drag maths keep using core coordinates, so the rules in `onUp` (middle of the core -> the cell under it) do not change. A tab never decides the cell.
- A touch: `clip-path` also clips hit testing, so the empty corners of the box do not take a touch away from a piece or cell under them; a tab is part of its piece and takes the touch (more to hold, never less).
- Placed pieces stay `pointer-events:none` (already so), so a placed neighbour's tab never takes a tap from the empty cell under it; the cells (`z-index:1`) sit under pieces (2-3) only for a piece that is *not* placed. Case to test: select a piece, tap the part of a cell that a placed neighbour's tab covers: the piece must still be put into that cell.
- Snap: unchanged (exact cell only, no distance to a tab, no score).
- A tab shows a small piece of the neighbour's picture in the neighbour's empty place (the real jigsaw look): **kept, decided**. The empty place's dashed outline is drawn over it (the outline belongs to the neighbour's shape, so the knob's head sits inside a blank outline).

## 4. The tray and small screens
- The tray has the same grid, no gap, so knobs of neighbours would lie over each other and over the next piece's body. In the tray a piece is drawn at `scale(.8)` around its centre (body 80 %, knob 16 %, margin 10 %): tabs reach 4 % into the next slot's margin, never into a body; two tabs that face each other overlap by 9 % of a cell (z-order by slot, no effect on touch since the middle of the body decides). While held (`.drag`) and on the board the scale is 1 (the current 1.06 lift stays).
- **Touch area in the tray (decided with the 總PM):** the piece may look .8 size, but what a finger can hit is a transparent square `.pz-hit` (a `button`, no picture, `aria-label` of the piece) centred on the piece's slot, side `min(cellW, cellH)` (>= 52 because of the minimum below, so >= 48), and never wider than the slot pitch, so two neighbours never overlap. The `clip-path` of the piece cannot make this area (it clips touches too), so the piece itself gets `pointer-events:none` while it lies in the tray and the `.pz-hit` takes `pointerdown` (the same `onDown` handler, the piece it moves is `data-piece`); a piece that is being dragged or is on the board keeps today's rule (its own shape takes the touch; the hit square is removed when the piece is placed). Keyboard and `aria` stay on the `.pz-hit` (one tab stop per piece).
- Minimum: the body in the tray must stay >= 44 px (a finger), so the core must be >= **52 px** (the tray body looks .8 of it, 41.6 at 52; what can be touched is the 52 px square above: decided 52 with the 總PM). `layout.MIN` 44 -> 52.
- **Measured by calculation** (`layout.plan()` with the page's own mat maths, `matBox`, `usable`; no browser). The free ground is assumed: 10 px at each side, the top bar 56 px, the box of words 120 px high in a tall window and 75 px in a low one (real heights **未驗證**; I moved the box of words +-15 px and the table below did not change except as noted). Smallest side of a piece (core) in px, on the leather mat / on the whole stage (`wide`, used when the mat is too small):

| window | 4 pieces (2x2) | 6 (3x2) | 9 (3x3) | 12 (4x3) | verdict at 52 |
|---|---|---|---|---|---|
| 390x844 | 117 / 120 | 104 / 123 | 78 / 92 | 78 / 92 | all fit on the mat |
| 375x667 | 88 / 104 | 78 / 93 | 58 / 69 | 58 / 69 | all fit on the mat |
| 360x640 | 83 / 97 | 74 / 87 | 55 / 65 | 55 / 65 | all fit on the mat |
| 320x568 | 71 / 79 | 63 / 71 | **47** / 53 | **47** / 53 | 9 and 12 do not fit on the mat; the whole stage gives 53 (only 1 px over; 50 with the box of words 15 px taller) |
| 667x375 | 81 / 107 | 72 / 95 | 54 / 71 | 54 / 71 | all fit on the mat (54, 2 px over) |
| 568x320 | 68 / 88 | 60 / 79 | **45** / 59 | **45** / 59 | 9 and 12 do not fit on the mat; the whole stage gives 59 |

- What to do where it does not fit (decided here, in this order, nothing new to build beyond the first two):
  1. The page already falls back to the whole stage (`wide`) when the mat is too small; the rule becomes "the mat if the core is >= 52, else the whole stage if >= 52, else the count is not offered". That alone solves **568x320** (59) and gives **320x568** 53 (a thin margin).
  2. At 320x568 (a phone of 2013, the smallest window the page supports) 9 and 12 pieces are offered only if the whole stage gives >= 52; with the box of words at its measured height this is a coin flip, so I propose to **leave 9 and 12 out of the count picker below 340 px wide** (the child still has 4 and 6, and every picture can be finished; the done marks count a picture finished with any count, as today). 360x640 and up keep all four counts.
  3. Not chosen: a paged tray. The board itself needs `cols x 52 px` (4 x 52 = 208 px) and the board and the tray are the same size by design; paging the tray would not make the board wider. A smaller tray (pieces drawn smaller than their cell) was rejected because a child must see the piece at its real size to match it with the picture.
- Big windows: `MAX_CELL 160` and `bigK()` stay; `pad` grows with the cell.

## 5. The eye (hold to see the complete picture)
- Board: the picture leaves `.pz-board`'s background (that is what the ghost veil was hiding). A `.pz-peek` layer (the same cut picture, `opacity:0`, above the board and the placed pieces, `pointer-events:none`) fades in while the eye is held; `.complete .pz-peek{opacity:1}` replaces the "veil goes away" effect at the end.
- The board's empty places (decided): each place is drawn as the **jigsaw outline of its own piece, a dashed line**, on the cream of the board; no picture, no veil. The same path function that cuts the piece (`shape.js`) gives the outline, so a child finds a place by its shape. One `<svg>` over the board (`.pz-holes`, `pointer-events:none`, `fill:none`, `stroke:#b89a6a`, `stroke-dasharray:6 5`, 2 px) holds the 12 paths; the cells' own square `border: 1px dashed` goes. The tap target of a cell stays the square (a tap on a place must work for the selected piece even beside the knob). A filled place shows no dashed line (the piece covers it); a glow (the hint after two misses) becomes a glow on the outline: `stroke:#ffc83a` plus `filter:drop-shadow` on that path. Unit test: the outline path of a place equals the piece's clip path (same string).
- Button: a `.pz-btn` (52 px round, existing style) with the `look-eye` glyph, next to the back button in the nav row, `aria-label="看完成的圖"`. Pointer events: `pointerdown` shows (capture the pointer), `pointerup`/`pointercancel`/`lostpointercapture`/`blur`/`visibilitychange` hide. Keyboard: Space/Enter keydown shows, keyup hides. A tap shows it for as long as the finger stays; it never toggles on. While it is held the idle hand/glow timers are reset (`anyTouch`) and dragging is not started from the button.
- Reduced motion: opacity changes without the fade.

## 6. Tests
- Unit (`puzzle.test.js`): edges are complementary and flat at the border for every count; a new seed changes them; `shape.look` with edges returns a `path(` clip, `pad > 0`, the path is closed and stays inside the box (parse the numbers: min >= 0, max <= box); `cloth` still registered; `layout.plan` MIN 52.
- Unit, sizes: `layout.plan` + the mat maths in a table test of the six windows above (the numbers in 4 are the expected values, so a change of the mat or of MIN shows); a function `offered(counts, windowRoom)` (mat -> whole stage -> not offered) with the rule "nothing below 340 px wide offers 9 or 12".
- Browser (`check-puzzle.js`, 390x844, 568x320, 1024x768, 2000x1022; one count of 4 and one of 12): no `.pz-ghost`; every empty place has a dashed knob outline (an svg path equal to its piece's clip) and no square dashed border; the board shows no picture when nothing is held (peek opacity 0, board background none); holding the eye (mouse down) makes the peek opacity 1 and releasing 0; a lost pointer also hides it; every inner border of the placed pieces has no gap (a placed full board's composite equals the picture: sample a few pixels along each border of a screenshot against the unclipped picture, tolerance small); a piece dropped with its core over its cell is placed even when its tab is over another cell; dropped with the core over another cell it goes home; every tray piece has a `.pz-hit` square of >= 48 px (we build 52), no two squares overlap (rect test), a pointerdown on the corner of the square outside the .8 body takes the piece (select and drag both work), a placed piece has no `.pz-hit`; no tab covers another piece's body (rect test on the unscaled clip bounds); the tray body itself is not asked to be 44 any more; the tap-through case in 3; `complete` shows the whole picture; `check-puzzle-next-visible` and the games-house checks stay green.
- Looking at it (聽/看不到機器量不出來): do the knobs look like a jigsaw to a 5-year-old, is the seam visible on dark pictures, is the held eye easy to hold on a phone -> **需使用者確認**, with screenshots at 390x844 and 2000x1022.

## 7. Risks and open questions
1. `clip-path: path()` is fixed in px: redrawn on resize (`onResize` already re-renders by size key). Safari supports `path()` in `clip-path` since 13.1; the iOS app (Capacitor) is covered; a fallback to the `cloth` shape if `CSS.supports('clip-path','path("M0 0")')` is false.
2. `filter: drop-shadow` on 12 elements while dragging: cheap; on a 2000x1022 window the cell may reach 160 px, still cheap.
3. Existing saved progress is untouched (only the marks of finished pictures are stored).
4. Decided with the 總PM (final): core 52 px; 568x320 uses the whole stage; below 340 px wide only 4 and 6 pieces; tray touch square; empty places are knob-shaped dashed outlines; a tab may show a bit of the neighbour's picture; the eye is the existing `look-eye`. Still for Ryder: how the finished design looks (his own mock-up), nothing else open.
5. Estimated work: model+shape+unit tests half a day, UI+CSS one day, browser tests half a day, a pass on phone sizes half a day; no new art.
