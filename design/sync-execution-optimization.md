# Synchronous execution specialization (2026-12-11)

Status: measured implementation candidate, retaining all accepted public
contracts. No code generation, new API, dependencies, or release changes.
Baseline: ff6156850f8775b0d04c3fedcd695470ef55ea85.

## Design

Valchecker retrospective showed the biggest opportunities before codegen
are execution-local allocations and structural traversal. The implementation
selects a synchronous success-channel leaf runner for non-case own/project
Steps with no configured children. The general runner remains for child,
case, forward, raw, recovery and asynchronous execution. Empty child maps
use a fresh frozen empty object, not a shared mutable context. Failure
constructors, context, and projected-failure provenance remain invocation
local; declared code checks, verifyResult, reference checks and original
passed-through Failure identity remain. In particular a project callback
cannot authorize a stale, cloned or reentrant-recovered Failure.

Pipeline construction selects sync 0/1/2/N strategies; each executed
Step still passes verifyResult, and all execution-reference checks remain.
Async behavior is unchanged. No source-string parsing.

Object, strictObject and looseObject share one declared-field traversal.
Direct iteration removes the per-field success Result wrapper; failures are
collected in order with the existing flattenIssues and path projection.
On the first successful field, allocate own staging entries using native
Array.map create-data-property behavior; write only to already-own tuple
slots. On full success construct a fresh ordinary object via Object.fromEntries.
No extra getter reads, preserved own-key checks, callback order, symbol and
__proto__ safety, ordinary data descriptors, and no write into inherited
setters. Loose extras still use existing descriptor-enumerability logic;
strict extras retain their ordering. Subsequent child validation continues on
collect-all even when output is already doomed.

A push-based staging variant was rejected after a counterexample with
Object.prototype numeric setter: it invoked the setter and then failed
with TypeError from fromEntries; base and safe variants returned identical
normal own data properties. Eager safe staging was then rejected in favor
of lazy safe staging after a wide first-failure benchmark showed +7%
latency. No claim of hardening against arbitrary tampering with JS
intrinsics; inherited-setter behavior is part of the tested contract.

## Experiment method

Fresh dist builds on the same Node 24.20.0 / AMD Ryzen 5 3600 VM. Each
(variant, scenario) cell in separate process, two batches with rotated
variant order, 120 ms warmup, five 75 ms samples, median per process and
average of two medians for summary; preserve 256 native Results in a
ring to reduce scalar replacement. Check exact successful outputs and
failure counts on 64 prebuilt inputs per cell. Construction measured
separately with configured Pipelines retained. Quiet host. Not formal
statistical impact gates, cross-platform or public competitor claims.

Initial ablation: base vs empty child map vs specialized sync leaf vs
leaf plus short Pipeline. The first combined candidate improved String
299 to 130 ns, flat object 7708 to 5583 ns, but construction regressed
substantially. Compact revision removed additional configuration-time
closures and duplicate leaf run wrapper. Its paired confirmation gave
String 292 to 135 ns, text 878 to 481 ns, flat object 7952 to 5574 ns;
String construction +9%, flat construction +2%.

Object ablation: compact vs direct declared-field loop (old per-key
defineProperty) vs direct loop with entries. Direct loop reduced flat
collect-all failure latency about 30%, but not successful latency.
Native fromEntries improved successful latency; safe own-slot staging kept
most of that benefit. Extra wide fail-fast first/last cells then
discriminated eager and lazy staging.

## Final confirmation

Average of two process medians, ns/op; lower is better.

| Scenario | Base | Candidate | Ratio (base/candidate) |
|---|---:|---:|---:|
| string | 291.5 | 130.5 | 2.23x |
| string-failure | 382 | 226.5 | 1.69x |
| text | 881 | 484.5 | 1.82x |
| text-failure | 965 | 569.5 | 1.69x |
| flat | 7645 | 4140.5 | 1.85x |
| flat-failure | 9560 | 4752 | 2.01x |
| nested | 7760.5 | 4945 | 1.57x |
| nested-failure | 9799.5 | 6778.5 | 1.45x |
| transform-0 | 24.5 | 16 | 1.53x |
| transform-1 | 78 | 52.5 | 1.49x |
| transform-2 | 135.5 | 98 | 1.38x |
| transform-10 | 547.5 | 549.5 | 1.00x |
| construct-string | 6760 | 7059.5 | 0.96x |
| construct-text | 21406.5 | 20822.5 | 1.03x |
| construct-flat | 141053 | 135630.5 | 1.04x |
| wide-fail-first | 10161 | 9736 | 1.04x |
| wide-fail-last | 92483.5 | 44014.5 | 2.10x |

Final revision retains the lazy-safe variant. Wide first-failure avoids
eager staging and is slightly faster in this run, wide last-failure
about 2.1x faster. Ten-step transforms are effectively unchanged; simple
construction has a small observed increase, while text and flat object
construction improve. No statistical equivalence claim from two batches.

## Bundle cost

The fixed Vite 8.3.8 ES2022 consumer suite passed; comparison with the
previous local report (same package runtime and bundle fixture sources,
Node 24.20.0, Vite 8.3.8) shows gzip increases of 51 bytes for inline-one
(1.8%), 325 bytes for string-only (6.4%), 317 bytes for validation-three
(6.0%), 354 bytes for nested-structure (5.4%) and 386 bytes for all-public
(1.7%). This is the cost of alternative execution paths, not a tree-shaking
failure. Report all increases explicitly; no numeric bundle gate or
competitor-parity claim. Revisit code-size cost in later optimization
waves. See execution-bundle-comparison.json.

## Reproduction

From the baseline and candidate revisions run pnpm build, copy their
packages/stepweave/dist directories into a fresh isolated directory named
base and object-lazy respectively. Copy execution-cell-probe.mjs.txt as
cell.mjs and execution-cell-runner.mjs.txt as run.mjs into that directory.
Run node run.mjs base object-lazy; SCENARIOS can select a comma-separated
subset. The initial ablation artifacts record intermediate exploratory
builds; only the selected implementations are retained in Git commits.
The final baseline/candidate check can be reproduced directly from Git.

Raw experiment data lives under design/experiments.
