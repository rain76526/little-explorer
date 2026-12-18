# Tests

Zero dependencies. Requires Node 20+ (tested with 22).

```bash
node --test "tests/unit/*.test.js"
```

Unit tests cover the pure modules in `src/domain/` and `src/storage/`. Browser (E2E) checks are run by hand for now and are not part of the repo.
