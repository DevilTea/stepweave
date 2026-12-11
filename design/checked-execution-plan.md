# Private checked execution plan

Status: implementation candidate, not a public compiled execution API. Follows
the accepted private lowering direction recorded in [decisions](decisions.md).
The earlier [structural prototype](structural-jit-research.md) used a separate
semantic implementation and a single final Result. This version deliberately
retains intermediate native Results and the checked Step, child and pipeline
boundaries; the single-final-Result optimization is unresolved.

## Implementation

- A typed private recipe associates an owned configured Step's immutable
  Definition identity with a function for the captured configuration. It is
  not dispatched by operation name or public source strings. The registry is
  weak, and is not a package export. Capture must be explicitly enabled
  within the private source research harness before configuring the schema.
  Previously configured graphs fall back; public package entry points never
  activate capture.
- String, number, literal, trim, minLength, array and object share a semantic
  kernel between ordinary execution and lowering; the validation adapter
  produces the same own Issue representation. Configuration and public
  signatures remain unchanged. The initial supported subset is intentionally
  small. Array/object lower their actual captured children and policy.
- A private preparation pass dispatches through the recipe graph and the
  framework-owned nested pipeline identity. Only closed synchronous
  success-channel graphs, bounded to 256 visited nodes and depth 32, are
  accepted. Unknown/opaque operations, cases, recursion, recovery and async
  graphs fall back to the exact original execute function before any input
  execution. There is no code generation, retry, public opt-in or automatic
  tier selection.
- The plan does not dynamically create user callback context or check
  user-authored failure provenance: those operations cannot enter this
  trusted subset. The original checked interpreter remains the sole public
  execution route. Inspectable implementation callback source reflects the
  shared kernel calls; it is not standalone executable code. A semantic kernel bug would still need independent tests;
  shared implementation alone is not proof of parity.

## Verification and caveats

The differential probe exercises 18 fixed graphs (788 inputs), 64 seeded
graphs (2,048 inputs, 913 successful and 1,135 failed), full native Results,
Issue ordering, captured mutable shape, sparse arrays, special keys, getter
order and exceptions, fallback and graph bounds. It also reproduces the
previous inherited Object.prototype.then divergence at entry and during an
input getter, with an additional getter read-count comparison. The explicit
prepared plan does not need Function construction. This does not establish
equivalence under arbitrary intrinsic monkey-patching, for example mutation
of an iterator or Object.fromEntries. A hostile inherited then accessor
that mutates the native Result itself can still change provenance behavior;
the initial probe recorded this counterexample. The [follow-up](checked-plan-followup.md)
fixes the reproduced Step-boundary mismatch and measures the cost of preparation. No runtime compatibility contract is
changed by this private candidate. A future optimization must communicate
any narrower assumptions explicitly.

Unit regression tests are included in normal CI. The larger probe is
reproducible against source, not a package export.

## Warm plan results

Node 24.20.0, AMD Ryzen 5 3600. Private source SSR bundle, separate process
per scenario and variant, two rotated batches of five 100 ms samples after
150 ms warmup. Average of process medians, ns/op, retaining 256 native Results.
All 64 inputs per cell are checked for full Result equality before timing.
Preparation is excluded: these are private observations, not public claims.

| Scenario | Interpreter | Checked plan | Speedup |
|---|---:|---:|---:|
| string | 131 | 35 | 3.74x |
| string-failure | 235 | 52.5 | 4.48x |
| text | 481.5 | 145 | 3.32x |
| text-failure | 564.5 | 163.5 | 3.45x |
| flat | 3965 | 2021.5 | 1.96x |
| flat-failure | 4339 | 1747.5 | 2.48x |
| nested | 4414 | 1764 | 2.50x |
| nested-failure | 6003.5 | 2813.5 | 2.13x |
| array | 3482 | 1183 | 2.94x |
| array-failure | 6144 | 2793.5 | 2.20x |
| wide-first | 6751 | 291 | 23.20x |
| wide-last | 26085 | 11559.5 | 2.26x |

## Public path impact

Baseline: exact packed Stepweave from d898d8598071d1f5b39360390f74d3d6c8b4f7b6
(runtime unchanged through main bae814b); SHA-256
903bd98ebd4d5d9cdd7bdee9f942fb4ba347b0cdffae4c6cd92416c4b2641057.
Candidate: built dist with private capture disabled. Identical fixtures,
isolated processes, two rotated batches, 120 ms warmup, five 75 ms samples,
average of process medians. Comparative observations, not confidence intervals.

| Scenario | baseline ns/op | candidate ns/op | change |
|---|---:|---:|---:|
| string | 129.5 | 129 | -0.4% |
| string-failure | 227 | 223.5 | -1.5% |
| text | 496.5 | 493.5 | -0.6% |
| text-failure | 567.5 | 566.5 | -0.2% |
| flat | 3934 | 4092 | +4.0% |
| flat-failure | 4372 | 4575 | +4.6% |
| nested | 4535 | 4512 | -0.5% |
| nested-failure | 6304.5 | 6191.5 | -1.8% |
| wide-fail-first | 10964.5 | 11007.5 | +0.4% |
| wide-fail-last | 41677.5 | 42541.5 | +2.1% |

The first eager registry candidate changed flat construction by +10.1%;
a four-batch confirmation measured +12.1%. This version was rejected.
Four rotated batches of the same public construction measurement for the
new private capture candidate:

| Scenario | baseline ns/op | candidate ns/op | change |
|---|---:|---:|---:|
| construct-string | 6898.25 | 7354.25 | +6.6% |
| construct-text | 20094 | 21028.5 | +4.7% |
| construct-flat | 139837.5 | 137109.5 | -2.0% |

The flat construction regression was not reproduced in the updated version.
Simple construction cells still show small positive overhead; sample sizes
and V8/GC variation do not establish statistical significance.

Selective import bundle results (Vite 8.3.8, esbuild minification, gzip
bytes; same consumer fixtures as the repository bundle check):

| Fixture | baseline | candidate | delta |
|---|---:|---:|---:|
| inline-one | 2884 | 2884 | 0 |
| string-only | 5585 | 5631 | +46 |
| validation-three | 5769 | 5860 | +91 |
| fluent-three | 5773 | 5864 | +91 |
| nested-structure | 7049 | 7251 | +202 |
| all-validation | 19617 | 19916 | +299 |
| all-core | 5388 | 5388 | 0 |
| all-public | 23370 | 23709 | +339 |

No public compiler or capture entry point ships. The shared kernels and
registration wrappers still contribute code to built-in imports; unrelated
Core-only fixtures do not grow. This is not the eventual public compiler
footprint.

## Remaining gates

Do not activate the plan in the public interpreter. The [follow-up](checked-plan-followup.md) records provenance regression coverage,
preparation and lifecycle timings, and the remaining boundary behavior
that a single-final-Result backend would need to preserve.
A public API or default tier switch requires a separate accepted decision.
Keep competitor claims tied to exact packed public behavior.

## Reproduce

From the locked repository root (Node 24):

    T=$(mktemp -d)
    cp design/experiments/checked-plan-probe.ts.txt "$T/probe.ts.txt"
    cp design/experiments/jit-structural-build.mjs.txt "$T/build.mjs"
    cp design/experiments/jit-structural-run.mjs.txt "$T/run.mjs"
    node "$T/build.mjs" "$T"
    cd "$T"
    node out/probe.mjs verify
    node run.mjs interpreter plan


Raw evidence: checked-plan-warm-results.json, checked-plan-public-results.json,
checked-plan-construction-results.json, checked-plan-bundle-results.json,
and checked-plan-verification.json in design/experiments. The public comparison
uses execution-cell-probe.mjs.txt and execution-cell-runner.mjs.txt with base
and candidate dist directories; for construction only, change the batch loop
bound from two to four. The final verifier adds the residual counterexample
without changing the timed path.
