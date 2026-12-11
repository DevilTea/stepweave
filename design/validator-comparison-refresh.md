# Validator comparison refresh (2026-12-11)

Status: internal measured baseline, not a public performance promise. Replaces the shared-process timing methodology in [the original comparison](validator-comparison.md) without changing its recorded historical measurements. Stepweave after PR #18, exact packed artifact from d898d8598071d1f5b39360390f74d3d6c8b4f7b6, SHA-256 903bd98ebd4d5d9cdd7bdee9f942fb4ba347b0cdffae4c6cd92416c4b2641057. Valchecker checkout at 38a71630495b4a0f23bcc04d501810cfcd9e7b6c (0.0.33), Zod 4.6.7 (classic, explicit compile, Mini) and Valibot 1.6.0. Competitors are pinned for comparability, not a claim about currently latest versions. Node 24.20.0 on AMD Ryzen 5 3600.

## Runtime

Separate process for each (adapter, scenario), two rotated batches, 150 ms warmup, five 100 ms samples, average of two process medians. Keep 256 native Results and consume output or issue count. All adapters use their native Result APIs and collect all issues; 64 input values per cell were preflighted for equal successful outputs and failure counts. Output shape, error metadata, error messages and underlying semantics differ; this is not a complete equivalence claim. Schema instances are reused; compilation outside timed warm execution. Lower ns/op is better.

| Scenario | Stepweave | Valchecker | Zod classic | Zod compile | Zod Mini | Valibot |
|---|---:|---:|---:|---:|---:|---:|
| string | 128.5 | 11 | 12 | 14 | 12 | 13.5 |
| string-failure | 220.5 | 34.5 | 2446 | 2447.5 | 2265 | 98 |
| trim-min | 495.5 | 40 | 89 | 36.5 | 71.5 | 55 |
| trim-min-failure | 572 | 48 | 2578 | 2590.5 | 2631.5 | 123 |
| flat-10 | 3950 | 536.5 | 93 | 37 | 748.5 | 519.5 |
| flat-10-failure | 4408.5 | 650 | 2915 | 2961.5 | 3788 | 901.5 |
| nested-array | 4450 | 575.5 | 441.5 | 110.5 | 910 | 683 |
| nested-array-failure | 6233.5 | 1185 | 4107 | 4080 | 4879 | 1237 |

## Schema construction

Native runner construction, including configured schema and parse wrapper (explicit z.compile where selected), retaining 256 runner closures. Same isolated methodology, microseconds/op.

| Scenario | Stepweave | Valchecker | Zod classic | Zod compile | Zod Mini | Valibot |
|---|---:|---:|---:|---:|---:|---:|
| construct-trim-min | 18.74 | 0.67 | 8.37 | 26.52 | 2.66 | 0.13 |
| construct-flat-10 | 164.38 | 5.62 | 20.39 | 84.84 | 15.17 | 2.72 |
| construct-nested-array | 108.51 | 2.69 | 31.84 | 104 | 15.48 | 0.4 |

## Bundle size

Same Vite 8.3.8 minified ES2022 single-chunk library fixture and selective imports as the original comparison; gzip bytes, raw and Brotli in JSON. Valchecker was not measured in this bundle fixture.

| Scenario | Stepweave | Zod classic | Zod compile | Zod Mini | Valibot |
|---|---:|---:|---:|---:|---:|
| string | 5397 | 21272 | 29372 | 3584 | 905 |
| text | 5569 | 21282 | 29383 | 4053 | 1151 |
| nested | 6484 | 25293 | 33178 | 5953 | 1762 |

## Type inference / DX

Same original fixtures, TypeScript 6.0.3 strict noEmit NodeNext ES2022 skipLibCheck, nested name/tags exact output and 50-field schema. Stepweave keeps its unknown input boundary and code-level exhaustiveness (negative assertion for an invented failure code), other fixtures assert input-shape inference. All four compile; no Valchecker fixture. Compiler instantiations are fixture-specific, not editor latency or universally comparable type complexity.

| Adapter | Instantiations | Observed check time |
|---|---:|---:|
| stepweave | 16416 | 0.21s |
| zod | 2696 | 0.11s |
| mini | 3333 | 0.12s |
| valibot | 8204 | 0.14s |

The fluent/registry and selective-import assessment in the original comparison still applies. Stepweave preserves more precise declared failure causes than the input/output-only fixture captures. It is meaningfully smaller than classic Zod, but not Valibot or Zod Mini in these cases. Current packed warm structural runtime and construction remain substantially slower than Valchecker and Valibot. Do not mix these timings with the older shared-process results to estimate improvement; optimization waves have separate paired confirmations. The working [structural plan/JIT prototype](structural-jit-research.md) is not the packed product and is excluded from this table.

## Reuse the comparison suite

Run `pnpm bench:validators --verify-only` for semantic checks or
`pnpm bench:validators` for isolated runtime and schema construction timings.
See the [suite guide](../packages/stepweave/test/benchmarks/validators/README.md)
for pinned dependencies, archived artifacts and selectable fixtures.
The first complete run is recorded in [the suite baseline](experiments/validator-suite-baseline.json).

## Reproduce the historical run

Pack Stepweave at the revision above. In a fresh directory create the isolated consumer as in validator-comparison.md with exact dependency versions and copied pnpm policy files. Build Valchecker at the specified commit with its locked workspace dependencies. Copy experiments/validator-isolated-cell.mjs.txt to cell.mjs and experiments/validator-isolated-run.mjs.txt to run.mjs, substituting the absolute Valchecker checkout for __VALCHECKER_ROOT__. On an idle host:

    node run.mjs
    SCENARIOS=construct-trim-min,construct-flat-10,construct-nested-array node run.mjs

Use the existing validator-bundle-probe.mjs.txt and validator-dx-probe.mjs.txt with the updated packed package and __REPO_ROOT__ substitution for the other reports. Raw observations are retained in validator-isolated-results.json, validator-isolated-construction.json, validator-isolated-bundle-results.json and validator-isolated-dx-results.json.
