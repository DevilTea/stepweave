# Engineering baseline

Accepted decisions: EB1–EB5 in [decisions.md](decisions.md). The measured R3 baseline is [engineering-baseline.json](../packages/stepweave/test/engineering-baseline.json), commit `61e8622d0cf6325a62e6fa4385950736d7cb95fa` (2026-12-08). It is historical evidence, not a generated file or a set of enforceable budgets.

## Commands and artifacts

| Command | What it verifies or measures | Output |
| --- | --- | --- |
| `pnpm test:coverage` | Unit tests and seeded shared-invariant properties; source only | `coverage/coverage-final.json`, `coverage/coverage-summary.json` and text |
| `pnpm test:scalability` | Public declaration inference and compilability at fixed sizes | `reports/scalability.json` |
| `pnpm test:bundle` | Stable minified consumer scenarios and gzip deltas against baseline | `reports/bundle.json` |
| `pnpm bench:runtime` | Repeated built-runtime execution and construction measurements | `reports/runtime.json` |
| `pnpm test:contracts` | Exact installed tarball, declarations without skipLibCheck, ownership, optional peer and tree-shaking invariants | Console |

Build the package before running scalability, bundle, runtime or contract checks. `pnpm check` includes every check except runtime benchmarks. CI uploads engineering reports on Node 24 and separately verifies the exact packed runtime on Node 22. Local reports are ignored by Git.

## Coverage and properties

Original statements 95.44%, branches 91.51%, functions 99.27%, lines 94.92%; 33 runtime tests. Negative cases around authoring metadata, invalid channels/case selection/configuration and Standard Schema empty-Issue assertions are notable remaining opportunities. Coverage percentages are observations; passing all tests is mandatory. A shared traversal and issue projection property suite uses a fixed seed and 200 runs per property. Prefer properties for ordering, identity, invariants and composition; preserve precise example assertions for known edge behavior.

## Type scalability

Fixtures are generated in a temporary consumer containing only the built public package (manifest and dist). Each compiles independently with strict TypeScript, no emit, NodeNext, ES2022 and skipLibCheck to reduce unrelated library-check cost. The separate packed contract compiles without skipLibCheck. Exact equality assertions check success and distinct failure unions. Cases cover 50/200 repeated and distinct-failure tuple/fluent Steps, 200 object fields and union branches, 50 array layers, and 16/128 separately authored factories with distinct codes. Cases are synthetic: the authoring and registry patterns do not fully model heterogeneous future overloads. No wall-clock or instantiation gate; compiler errors fail the check. The historical measurements used the same public built declarations but a temporary symlink, not the current isolated copy.

## Bundle measurement

Use Vite ES library mode, ES2022, esbuild minification and Node zlib gzip/brotli. Require self-contained single chunks. Fixed scenarios cover inline-only, string-only, selected three Steps, fluent, nested structures, and export-all barrels. Compare gzip bytes to the historical baseline (including broad export-all scenarios, which will grow as Steps are added). The hard tree-shaking assertions in packed contracts remain authoritative. Inspect deltas rather than blocking on an arbitrary percentage. Compiler, bundler and Node version changes can invalidate size comparisons.

## Runtime

Run after a clean build on a quiet machine with a stable Node version. Warm up 125 ms per scenario, then seven samples of at least 100 ms each; report median/min/max ns/op and machine metadata. Measure pre-built execution separately from tuple and fluent construction using preconfigured Steps, plus nested validation success/failures and async stages. Direct arithmetic is a synthetic control and can be optimized by V8; do not interpret its ratio as an application slowdown. These are built-output microbenchmarks, not representative end-to-end workloads.

R3 measurements on Ryzen 5 3600 VM, Node 24.20.0: sync 1/10/100 inline steps took about 76 ns/547 ns/5.10 µs; tuple construction at 200 steps took 10.45 µs, fluent append 1.14 ms. Execution scales roughly linearly; fluent construction rebuilds the immutable pipeline on each append and has quadratic aggregate work. Defer lazy materialization and JIT until evidence shows a meaningful use case. Run runtime benchmarks manually, never as a shared CI timing gate.

## Next

Maintain fixed scenarios across migration and add representative heterogeneous registry/type fixtures as needed. Update a historical baseline only deliberately, preserving provenance and documenting toolchain or scenario changes. Establish numerical regression gates only after comparable measurements justify a tolerance.
