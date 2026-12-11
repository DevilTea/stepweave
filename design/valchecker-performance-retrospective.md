# Valchecker performance retrospective (2026-12-11)

Status: research evidence and candidate optimization sequence, not a new
public API or accepted change to Stepweave's runtime contracts.

Reviewed Valchecker main 38a71630495b4a0f23bcc04d501810cfcd9e7b6c
(0.0.33), including merged diffs, PR evidence and the final runtime.
Stepweave baseline e369f351 (the packed 0.0.0 artifact documented in
validator-comparison.md; no runtime changes in #15).

## Historical evidence and transferability

| Valchecker change | Evidence | Stepweave consequence |
|---|---|---|
| [Object metadata](https://github.com/DevilTea/valchecker/commit/605952f) | Commit reports 15–20% improvement for simple objects | Stepweave already normalizes shape and captures keys; execution still rebuilds child handles per invocation. Profile and specialize the plan, not the public API. |
| [Core hot paths #19](https://github.com/DevilTea/valchecker/pull/19) | Two independent impact runs, six paired observations: 12 stable improvements, 6 neutral, 15 unstable, zero stable regressions. Representative gains: array 100 valid 20.7%, array 100 invalid last 22.8%, flat object invalid last 64%. Internal tarball +92 bytes (+0.37%). | Configuration-time 0/1/2/N execution strategy; eliminate redundant per-call closure/context work while retaining Result checks and ownership. |
| [Collection allocation #44](https://github.com/DevilTea/valchecker/pull/44) | Lazy issue arrays and first-source index rather than per-entry metadata objects. CI passed; detailed artifact unavailable at the time. | Compatible candidate under Stepweave's snapshot and collision provenance contracts. |
| [Structural sync #51](https://github.com/DevilTea/valchecker/pull/51) and [mode-specific strategy #62](https://github.com/DevilTea/valchecker/pull/62) | #62 final impact verdict improvement, nested valid +5.3%, no stable meaningful regression; an extra public finalization call caused an initial regression. | Explicit sync/async modes already exist. Select wrappers at configuration time, avoid mode/provenance overhead where contracts allow, not public parallel executor APIs. |
| [Remove runtime-step freezing #49](https://github.com/DevilTea/valchecker/pull/49) | Impact verdict improvement, no stable regression. | Not a blanket license to unfreeze observable Definition graphs or ownership contracts. Consider private-only structures and construction benchmark. |
| [Prototype dispatch and collection #67](https://github.com/DevilTea/valchecker/pull/67) | Primitive execute 39.6 to 11.5 ns; raw executor read 39 to 6.8 ns. Map first-invalid about 820 to 26 ns after a deliberate live-iteration breaking change. | Stepweave already uses a shared prototype and own execute; not a current Proxy bottleneck. Map/Set live iteration violates accepted NC2 and must not be copied. |
| [Loose object #58](https://github.com/DevilTea/valchecker/pull/58), [Map #59](https://github.com/DevilTea/valchecker/pull/59), [Set #60](https://github.com/DevilTea/valchecker/pull/60), [Set #145](https://github.com/DevilTea/valchecker/pull/145) | Delay output materialization, including a sparse source-index buffer after failures so collect-all collision provenance stays correct. | Evaluate already-snapshotted inputs; never skip checks needed to report subsequent collect-all failures or change output identity. |
| [Intersection #107](https://github.com/DevilTea/valchecker/pull/107) | Initially reported larger improvement; corrected final remeasurement about +26% warm throughput, +11% cold. Getter and key mutation fixes cost some gain. | Retain once-read accessor snapshots, live enumerability/key rules and graph topology. Benchmark safe data-property materialization rather than naive assignment or rereading with spread. |
| [Issue snapshot #146](https://github.com/DevilTea/valchecker/pull/146) | Single-issue specialization and positional traversal. | Profile failure allocation independently; preserve issue path, count, order and identity rules. |

The old canJIT setting in commit 84f7d2d was a capability probe
(new Function returning true), not an active code-generating executor; its
parameter was unused/commented in createPipeExecutor. b99214d removed it.
The broad documented gains above were non-codegen improvements.

Important negative transfer: Valchecker's ordinary object writer assigns
most keys and special-cases __proto__. Stepweave must preserve safe own
writable/configurable/enumerable data properties even when inherited setters
exist. Naive assignment or merely special-casing __proto__ is not a general
replacement. Object.fromEntries or a carefully specialized data-property
construction plan is a candidate, not a decision. Loose extra-key
enumerability and original receiver getter reads differ from Valchecker's
descriptor-copy contract.

## Fresh independent-process comparison

Node 24.20.0, AMD Ryzen 5 3600, freshly built Valchecker checkout and exact
previously packed Stepweave. Both selectively register five factories.
Identical successful parse outputs and invalid issue counts checked for each
of 64 prebuilt inputs; both collect all issues. Native Result objects and
issue representations differ; no claim of complete equivalence. Each cell
is isolated in a separate process; two batches, reversing adapter order,
200 ms warmup and five 120 ms samples per process. Median per process.
A second run retains the most recent 256 Results and reads them after the
run, reducing scalar replacement opportunities. Numbers below are averages
of the two process medians of that retained run, ns/op (lower is better).

| Scenario | Valchecker | Stepweave |
|---|---:|---:|
| String | 11 | 289.5 |
| String failure | 25 | 381 |
| Trim/min | 40 | 858.5 |
| Trim/min failure | 53 | 965 |
| Flat 10-field object | 540 | 7662 |
| Flat 10-field object failure | 588.5 | 9042.5 |
| Nested object/array | 555.5 | 7522.5 |
| Nested object/array failure | 1171 | 9249 |

The non-retained run (raw samples also saved) measured Valchecker primitive
success at 5 ns instead of 11 ns, corroborating that the consumption
pattern matters. These are limited warm workloads, not formal impact
verdicts or published competitor claims. The historical suite documents
that cell isolation changed the median per-cell measurement by 24.5% and
adapter ratios differently. The earlier Stepweave comparison used a shared
process with rotated order: do not silently combine those numbers with
this run. Expand the harness to per-cell process isolation for all competitors
before public comparisons. Separate cold, construction, warm, first/all
failures, and interpreted/generated-code views; adopt paired base/candidate
measurement with confidence intervals and independent confirmation for
blocking regressions. See [Valchecker benchmark methodology](https://github.com/DevilTea/valchecker/blob/38a71630495b4a0f23bcc04d501810cfcd9e7b6c/benchmarks/README.md).

Follow-up: [source-level transfer notes and round sequence](valchecker-transfer-notes.md).

## Stepweave profile and next experiment

A 4.5-second sampled CPU profile of a ten-field valid object on the previous
packed Stepweave artifact collected 7,640 samples; writeObjectField alone
accounted for 2,107 (27.6%), and two invocation frames at the factory
runChannel body for 1,717 and 979. visitIndexed received 1,011 samples.
Samples are self-hit attribution, not causal improvement estimates.
See experiments/object-profile-summary.json and object-profile-probe.mjs.txt.
The source builds closures, context, and a frozen child handle record on
each executed Step, including empty children. Prioritize:

1. Isolate non-codegen synchronous success-channel leaf wrappers and a short
   pipeline plan, avoiding per-call child handle setup when no children are
   present. Cover both own and project policies: validation leaves such as
   string use project, whose execution-local failure provenance must remain
   enforced. Keep fresh observable context where needed; verify malformed
   Results, failure codes, reentry, exceptions, channels and recursive bindings.
2. Direct structural traversal plus safe data-property materialization;
   measure separately and in combination to avoid misattribution.
   Keep own-key, shape snapshot, failure ordering and getter contracts.
3. Lazy collect-all allocation and snapshot-compatible collision metadata.
4. Compare all to the verified interpreter and Valchecker before exploring
   bounded structural JIT specialization. Do not make a fast path a
   codegen-only feature or introduce a public compile API from this evidence.

No runtime changes, new dependencies or policy relaxation in this research.

## Reproduce

Use the packed Stepweave isolated consumer in validator-comparison.md.
Freshly build Valchecker at the revision above using
pnpm --filter valchecker... build from its checkout with its locked
dependencies installed. Copy valchecker-cell-probe.mjs.txt to legacy-cell.mjs
in the isolated consumer, replacing __VALCHECKER_ROOT__ with its checkout
path, and valchecker-cell-runner.mjs.txt to legacy-run.mjs. Run:

    node legacy-run.mjs
    ESCAPE_RESULTS=1 node legacy-run.mjs

Both runs require an otherwise idle host. Raw results files contain all
process samples. Re-run the profile by copying object-profile-probe.mjs.txt
to profile.mjs in the same consumer and executing it with Node.

Follow-ups: [Synchronous execution](sync-execution-optimization.md), [collection execution](collection-execution-optimization.md), [structural JIT research](structural-jit-research.md), and [refreshed validator comparison](validator-comparison-refresh.md).
