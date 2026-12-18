# Tests

Zero dependencies. Requires Node 20+ (tested with 22).

```bash
node --test "tests/unit/*.test.js"
```

Unit tests cover the pure modules in `src/domain/` and `src/storage/` (task table and instances, round stars and settlement with certificates, schema v1/v2/v3 validation and migration, and the save store with its v3/v2/v1 load order, rebuild guard and injected storage faults). Browser (E2E) checks are run by hand for now and are not part of the repo.
