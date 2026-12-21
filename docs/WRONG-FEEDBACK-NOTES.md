# Wrong-answer feedback: how it is built, and where it departs from the spec

Spec: `WRONG-FEEDBACK.md` (Codex). This note records what the code does and the one deliberate departure.

## Where things are

| Part | File |
|---|---|
| Which places to mark (pure, no UI) | `src/game/round.js`: `feedbackTargets`, returned by `complete()` |
| Marks, round-star bar, character, lock, failure panel, right-answer glow | `src/ui/round-ui.js` |
| Falling star | `src/ui/motion.js` (`dropStar`) |
| Soft sounds (placeholders, Web Audio) | `src/voice/sfx.js`: ids `sfx.feedback.try-again`, `sfx.feedback.success` |
| Placeholder pictures, ids fixed | `src/content/glyphs.js`: `star-full`, `star-grey`, `mark-wrong`, `mark-short`, `char-confused`, `char-happy`, `char-comfort` |
| Voice lines | `common.wrong`, `common.correct`, `common.fail`, `ui.round.keep-trying` (shown only) |

## Deliberate departure from the spec

**"Too few" shows one `?` box, not as many boxes as are missing** (spec section 2, counting row). Showing one empty
place per missing item tells the child how many are missing, which is the answer. Decided by 總PM on Ryder's behalf
to avoid giving the number away. The engine's `short` target carries no number at all (a unit test checks that).

## Things the code guarantees (each has a test)

- Only the Done button judges; picking, un-picking, dragging do not mark anything or take a star.
- A mark names only what the child placed (`wrongKind` is the placed kind). Slots and items that are right are never
  mentioned; fixed items are never marked.
- The same wrong arrangement again: same marks, same hint, no star lost, no new sound, never a failure.
- A new wrong answer: one sound, one star turns grey, voice is `common.wrong` then the level's hint.
- Third different wrong answer: calm panel, `common.fail` only, nothing written to storage.
- The answer area is locked for 1.5 s by a timer only; every screen change cancels it and the other timers.
- With reduced motion or a weak device: no shake, no falling star; marks, `?`, text, voice and the unlock timer stay.
- A failing animation or sound changes nothing else.

## Placeholders to replace

Character faces, stars, `?` marks and the two sounds are placeholders. The screens only know the ids above.

## Still to do

- Spec section 5: after a right answer, coin and certificate changes should appear as small pictures plus a short
  sentence. Today the existing `winText` sentence is used unchanged (no new pictures). Decided to leave for later.

## Not verified

Real iPad / phone; whether a 5-6 year old understands the marks within a second; sound level and the pause between
`common.wrong` and the hint on real speakers; how the shake and glow look; the placeholder faces and sounds.
