# Baseline of the approved preview, revision P4

Taken on 2026-12-23. It shows how the design looked and how fast it was before the implementation.

- **Pictures:** 1,080 in six themes, Arabic and English, desktop, tablet and phone: 14 pages and layouts, 7 open states, 2 printed pages, and the state sheet of every component with an example in Haly Teal. Taken twice: 1,079 identical, 1 within 12 pixels, 0 changed.
- `fingerprints.json` holds the SHA-256 of every picture. A fingerprint only matches on a machine with the same browser and fonts.
- `pictures/` holds 24 of them for reading. All others are made again from this commit: `sh build.sh && node tests/baseline.mjs capture <folder>` takes about three minutes.
- **Comparing a later build:** take both sets on the same machine with `APP_DIR=<folder>`, then `node tests/baseline.mjs compare <before> <after>`.
- **Speed:** `results/performance.json`, 27 measures, all within `tests/perf-budget.json`. Before is the product page pilot, after is this preview, measured in turns on one cloud machine. Read the comparison, not the times.

| Measure | Pilot | Preview | Limit |
| --- | --- | --- | --- |
| Page code, compressed | 125.7 KB | 130.3 KB | 150.8 KB |
| First load, page ready, slow phone | 1,764 ms | 1,872 ms | 2,029 ms |
| Open another page | 19.9 ms | 20.3 ms | 29.9 ms |
| Search, each key | 2.4 ms | 2.3 ms | 7.4 ms |
| Table of 10,000 rows, sort | 59.8 ms | 58.4 ms | 74.8 ms |
| Slowest theme switch, Haly Red | - | 17.3 ms | 50 ms |
