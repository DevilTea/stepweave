# Compile-time spike

Status: spike on branch `spike/compile-time`, not for main. Issue 31 still
rules out a compiled tier and new public entry points; this branch only
measures whether build-time code generation is worth changing that direction.

## What the spike does

- `src/internal/compile.ts` (`stepweave/compile`): `generateExecutorFactory(pipeline)`
  returns the source of `(fallback) => execute` for a closed set of built-in
  Steps: `string`, `number`, `boolean`, `trim`, `minLength` (number),
  `object`, `strictObject` and `array`, string keys only, either policy, any
  nesting. Anything else returns `undefined` and the schema keeps the
  interpreter.
- The executor is straight-line code: one issue list, created with its first
  issue; labeled blocks for fail-fast and collect-all; the output object
  literal written once on success.
- `src/vite.ts` (`stepweave/vite`): a Vite plugin. A module matching
  `*.schema.{js,ts,mjs,mts}` is evaluated once in Node through Vite's module
  runner (stepweave external, so the schemas come from the same package
  instance as the generator). Each exported Pipeline in the closed set gets
  `new __StepweaveCompiled(() => (original expression), factory)`: `execute`
  is the generated executor, and `definition`, `asStep` and `use` build the
  interpreter Pipeline on first use.

## Semantics

`test/compile-time/differential.mjs` runs 22 schemas (every policy pairing,
strict and loose, nested arrays, `__proto__` and integer keys, empty shapes)
over 2000 generated inputs each, plain, through getters and through logging
Proxies, and compares the Result (key order, property attributes, identities
into the input) and the log of traps and getter reads. 44,001 comparisons,
no difference. Eight mutants of the generator (`in` for the own check, a
literal `__proto__` key, `>` for `>=`, collect-all run as fail-fast, no then
guard, a field read twice, the strict key issue after the fields, the array
index left out of the path) are each caught.

The interpreter checks the Result of every structure Step, and that check
looks up `then`. The executor does not build those Results, so a realm with
`then` on `Object.prototype` runs the interpreter instead (checked once per
call, only when the graph has a structure). Not mirrored: a `then` getter
installed by user code during the same call, and replaced global intrinsics
(`Object.hasOwn`) that the interpreter calls on its own Results.

## Measurements

Validator suite, execution scenarios, the spike tarball
(`compile-time-spike-validator-suite.json`), ns per call:

| scenario | interpreter | compiled | valchecker | valibot | zod-compile |
|---|---|---|---|---|---|
| flat-10 | 363 | 126 | 350 | 321 | 37 |
| flat-10-failure | 756 | 168 | 541 | 677 | 3379 |
| nested-array | 489 | 157 | 591 | 610 | 117 |
| nested-array-failure | 1136 | 209 | 1009 | 1404 | 3588 |
| rtb-parse-safe | 510 | 143 | 467 | 433 | 42 |
| rtb-parse-safe-failure | 693 | 134 | 328 | 575 | 2012 |
| rtb-parse-strict | 1051 | 333 | 724 | 450 | 65 |

Leaf-only schemas (string, trim-min) run at the interpreter's speed; the
interpreter already reaches them through a direct bound leaf.

Construction at run time is creating the wrapper and calling the factory:
about 90 to 106 ns for trim-min, flat-10 and nested-array, against 2.8 to
18 µs for the interpreter in the same process. Generation itself costs 26 to
100 µs per schema at build time.

On flat-10 the own-property check (`Object.hasOwn` per declared key) is
about 76 of the 101 ns per call in a local profile. zod reads fields without
it; keeping it is a semantics choice, not a code generation limit.

## Open points before any main work

- A compiled export is a wrapper, not an owned Pipeline: it cannot be a
  child of an interpreter schema in another module, and it has no fluent
  methods. The wrapper could hand its interpreter Pipeline to composition.
- Vite only; unplugin would cover Rollup, webpack and esbuild.
- Source maps are not produced.
- Two new public entry points need the issue 31 direction changed.
