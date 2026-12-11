# Validator comparison (2026-12-11)

Status: measured research baseline, not a public benchmark claim or production
optimization decision.

Goal: combine the fluent and discoverable authoring experience associated
with Zod classic and selective factory imports associated with Valibot,
while retaining Stepweave's general Result pipeline and declared failure
typing. Zod Mini is a directly relevant comparison; Zod 4.6 also exposes compile.

## Method

Exact packed Stepweave 0.0.0 from main e369f351, Zod 4.6.7 (classic,
explicit compile, and mini), Valibot 1.6.0, Node 24.20.0 on AMD Ryzen 5 3600.
Packed artifact SHA-256: 8da56b0583dace67c3e8ec675c4b0faeb5eddb9f3b955e4532c618c134ff159f.
These were installed in an isolated consumer, not added to package dependencies.
Native result APIs are used: execute versus safeParse; no boolean-only
substitution. Identical valid outputs (including trim and stripping extras)
and invalid issue counts were asserted across 64 prebuilt inputs per case.
Collection validation uses collect-all; issue shape, message, error-building
cost and detailed ordering are not forced to be identical. Schema instances
are reused, warmup 150 ms per implementation, seven 100 ms measurements,
rotated ordering, median nanoseconds per operation; raw samples retained.
One host and one run, not a comprehensive platform or schema benchmark.

| Scenario | Stepweave | Zod classic | Zod compile | Zod Mini | Valibot |
|---|---:|---:|---:|---:|---:|
| String success | 293 | 19 | 19 | 17 | 19 |
| String failure | 410 | 2040 | 2421 | 2365 | 89 |
| Trim + min success | 859 | 137 | 58 | 143 | 64 |
| Trim + min failure | 995 | 2445 | 2555 | 2711 | 246 |
| 10-field object success | 7633 | 160 | 49 | 763 | 578 |
| 10-field object failure | 8699 | 3072 | 3301 | 4380 | 915 |
| Nested object + array success | 7787 | 606 | 151 | 1042 | 700 |
| Nested object + array failure | 9252 | 4154 | 4361 | 4954 | 1277 |

Construction (including parse wrapper creation and explicit z.compile where
applicable; repeated construction with identical shapes, five 60 ms rounds):
Stepweave 13.9 / 82.9 / 79.2 us for text / flat / nested; Valibot
0.12 / 3.02 / 2.00 us; Zod classic 11.9 / 24.4 / 36.4 us; compiled Zod
26.5 / 89.7 / 98.1 us; Mini 3.41 / 16.97 / 15.23 us.
Not cold application startup or cold generated-code latency.

## Bundle size

Vite 8.3.8 ES library build, minified ES2022, no externals, exports only a parse
function; imports are selective in Stepweave and static in competitors.
One chunk per entry. Gzip bytes (raw and Brotli sizes in results JSON).

| Scenario | Stepweave | Zod classic | Zod compile | Zod Mini | Valibot |
|---|---:|---:|---:|---:|---:|
| String | 4930 | 21272 | 29372 | 3584 | 905 |
| Trim + min | 5107 | 21282 | 29383 | 4053 | 1151 |
| Nested object + array | 5984 | 25293 | 33178 | 5953 | 1762 |

Stepweave substantially reduces classic Zod's bundle size, but does not
match Valibot. Mini is close on the nested workload and smaller in the
primitive workloads. General pipeline machinery raises the minimum cost.

## DX

Same text constraint after imports:

```ts
const b = createBuilder({ string, trim, minLength })
const stepweave = b.string()
	.trim()
	.minLength(3)
const classic = z.string()
	.trim()
	.min(3)
const mini = m.string()
	.check(m.trim(), m.minLength(3))
const valibot = v.pipe(v.string(), v.trim(), v.minLength(3))
```

- Stepweave requires an explicit registry once, then offers contextual
  fluent operations, with registered factories and core operations visible
  to autocomplete. Register once per application/domain, not per schema.
- Classic Zod needs no registry and supplies directly chainable methods;
  Mini exchanges most dedicated fluent refinements for check composition.
- Valibot has composable functional calls, precise selective imports, and
  less fixed runtime cost. Its pipe is not the same fluent discovery model.
- Stepweave's typed Result exposes declared failure codes (e.g. notMinLength
  and notText); this permits exhaustive domain handling. That is a separate
  property from each library's output type inference and conventional issue
  format. Do not claim competing issue types are untyped.
- With the same nested name/tags schema, all four inferred the exact
  expected output. Stepweave Input is unknown at a validation boundary,
  while the other three expose the inferred input shape; their safeParse
  methods still accept unknown input. Stepweave rejects madeUp as an
  undeclared failure code in the compiler fixture.
- A 50-field schema fixture plus the above compile assertions, independently
  compiled with TypeScript 6.0.3, strict, noEmit, NodeNext, ES2022,
  skipLibCheck, gave 16,416 / 2,696 / 3,333 / 8,204 instantiations for
  Stepweave / classic / Mini / Valibot. This is a spot check, not an
  editor latency study; fixture-specific assertions are not identical.

## Interpretation and next research

Neither runtime parity nor Valibot-level footprint has been established.
On structural success, Stepweave trails even uncompiled alternatives by
large margins. Dispatch unrolling only modestly improves this (see
jit-dispatch-research.md). Profile configuration-time lookup separately from execution-time Result allocation,
child dispatch and structural traversal before deciding where codegen
is justified. Measure a non-codegen fast path against the interpreter
and then structural specialization, including failure semantics, callbacks,
getters and recursion. Keep precise typed errors and selective imports
as invariants rather than remove them to improve benchmark scores.
Do not publish a performance comparison as a product promise.

## Reproduction

Run pnpm install and pnpm build from the root at the baseline commit; pack
the built stepweave package with pnpm pack to an isolated directory. Set
ROOT to the absolute repository directory, and in that directory create a
private package.json with type: module and exact dependencies
stepweave: file:./stepweave-0.0.0.tgz, zod: 4.6.7, valibot: 1.6.0.
Copy the repository pnpm-workspace.yaml and .npmrc (installation policy),
then run pnpm install --ignore-scripts --strict-peer-dependencies.

Copy experiments/validator-runtime-probe.mjs.txt to bench.mjs.
Copy validator-bundle-probe.mjs.txt to bundle.mjs and
validator-dx-probe.mjs.txt to dx.mjs, replacing __REPO_ROOT__ with ROOT.
Run each with Node in the isolated consumer; run runtime on an idle host.
Results JSON files record the actual first run. The source snippets
are research fixtures, not production lint/typechecked modules; the
generated DX fixtures are checked by TypeScript.

References: https://zod.dev/ , https://zod.dev/packages/mini ,
https://zod.dev/compilation , https://valibot.dev/guides/introduction/ .

Follow-up: [Valchecker performance retrospective](valchecker-performance-retrospective.md) adds an isolated-process legacy baseline.

Follow-up: [Validator comparison refresh](validator-comparison-refresh.md) uses the packed post-PR #18 runtime and independently isolated retained-Result cells for all adapters, including Valchecker.
