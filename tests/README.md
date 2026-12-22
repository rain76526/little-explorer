# Tests

Zero dependencies. Requires Node 20+ (tested with 22).

```bash
node --test "tests/unit/*.test.js"
```

Unit tests cover the pure modules in `src/domain/` and `src/storage/` (task table and instances, round stars and settlement with certificates, schema v1–v4 validation and migration, level reward rules (coin difference, certificate gate), the round engine (tap/remove/cap, free re-selection, wrong-answer counting, failure, seeded retry, random-tap simulation), the voice player and voice lines, level unlocking, the forest levels (every possible fill is played and counted), targeted placement in the round engine, and the save store with its v4/v3/v2/v1 load order, rebuild guard and injected storage faults). Browser (E2E) checks are run by hand for now and are not part of the repo.

Browser checks (`tests/browser/check-*.js`) need a static server on the repo folder, `PLAYWRIGHT_CORE` and `CHROME`. A new player is first asked who she or he is, so every check except `check-outfit.js` starts with `require('../helpers/answer-pick.js')`, which answers that screen like a child (girl, two taps) after each `goto`/`reload`.
