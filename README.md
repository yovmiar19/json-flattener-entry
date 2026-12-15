# Fastest Nested JSON Flattener to Dotted CSV

[![make.fun bounty](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/yovmiar19/json-flattener-entry/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/yovmiar19/json-flattener-entry/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

Node.js 22 entry (`main.ts` importing `main.mjs`) that flattens a JSON array
of nested objects into a dotted-column CSV table, byte-exact and built for
least CPU time:

- native `JSON.parse`, one recursive walk per row
- a trie of key segments, so repeated dotted paths cost one short-key lookup
  per segment instead of rebuilding and rehashing the full column name;
  dotted keys and the same nested path share one column
- null-prototype maps, so `__proto__` / `constructor` keys stay ordinary
- cells stored pre-quoted in two flat arrays; quoting only when a field
  holds a comma, quote, LF or CR
- header in JavaScript's default string sort order
- dense rows assembled by slot-fill + join, sparse rows by sorting their
  few cells and emitting comma runs for the empty columns

Reads the single `.in` file in `MAKEFUN_INPUT_DIR` (default `/input`) and
writes the matching `.out` file in `MAKEFUN_OUTPUT_DIR` (default `/output`).
