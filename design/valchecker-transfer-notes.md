# Valchecker implementation notes for Stepweave

Priority (2026-12-12): pursue competitive ordinary interpreter performance
before further JIT work, as accepted in [decisions.md](decisions.md#interpreter-first-performance-accepted-2026-12-12).
Valchecker is the pinned non-codegen reference; the explicit Zod Compile
adapter remains a comparator, not a reason to introduce generated code.
Keep the historical JIT experiments separate from this optimization series.

Source revision: Valchecker 0.0.33,
[38a71630495b4a0f23bcc04d501810cfcd9e7b6c](https://github.com/DevilTea/valchecker/tree/38a71630495b4a0f23bcc04d501810cfcd9e7b6c).
The [historical retrospective](valchecker-performance-retrospective.md)
records the upstream PR measurements. The
[shared comparison suite](../packages/stepweave/test/benchmarks/validators/README.md)
records what the pinned versions do on the same fixtures.

## Source observations

| Valchecker implementation | Stepweave cost or constraint | Candidate |
|---|---|---|
| [Object](https://github.com/DevilTea/valchecker/blob/38a71630495b4a0f23bcc04d501810cfcd9e7b6c/packages/internal/src/steps/object/object.ts#L123-L148) stores keys, optional flags and each child's raw executor at setup. [Array](https://github.com/DevilTea/valchecker/blob/38a71630495b4a0f23bcc04d501810cfcd9e7b6c/packages/internal/src/steps/array/array.ts#L65-L74) captures the item executor and sync mode. | The existing checked interpreter builds a frozen handle map per structural invocation. Public authoring callbacks can observe handle identity. Recursive handles carry an invocation's lexical context. | Keep reusable handles for the closed built-in Object and Array kernels. Keep the child Result check, and build a fresh handle map for a lexical execution context. |
| [The sync pipeline](https://github.com/DevilTea/valchecker/blob/38a71630495b4a0f23bcc04d501810cfcd9e7b6c/packages/internal/src/core/core.ts#L485-L506) selects 0/1/2/N runners. [addSuccessStep](https://github.com/DevilTea/valchecker/blob/38a71630495b4a0f23bcc04d501810cfcd9e7b6c/packages/internal/src/core/core.ts#L982-L1008) captures its wrapper and builders once, then passes the value to the kernel. | The public pipeline already has 0/1/2/N sync strategies. The checked leaf still constructs per-invocation authoring helpers and validates native Results. The private prepared plan also has a general loop. | Measure the remaining leaf wrapper cost in isolation. Bind helpers at setup only where trusted kernels cannot expose them. Keep Result verification and projection provenance. |
| [Runtime instances](https://github.com/DevilTea/valchecker/blob/38a71630495b4a0f23bcc04d501810cfcd9e7b6c/packages/internal/src/core/core.ts#L1115-L1141) share fluent methods on a prototype, store executors directly and initialize metadata consistently. | Stepweave already has a shared fluent prototype and own execute. Its setup still snapshots Definition metadata and registers owned nodes. | Profile construction and remove duplicate work where metadata and ownership can be preserved. The upstream Proxy removal is historical context. |
| [Object writes](https://github.com/DevilTea/valchecker/blob/38a71630495b4a0f23bcc04d501810cfcd9e7b6c/packages/internal/src/steps/object/object.ts#L107-L118) use ordinary assignment for most keys. The loop discards output after failure while continuing to collect the required issues. | Stepweave's output writes must avoid inherited setters and create own data properties for symbol, numeric and prototype-like keys. Its staging loop already stops keeping output after failure. | Test safe staging layouts separately from dispatch. Preserve own-key checks, single getter reads, output descriptors and issue order. |
| [Failure finalization](https://github.com/DevilTea/valchecker/blob/38a71630495b4a0f23bcc04d501810cfcd9e7b6c/packages/internal/src/core/core.ts#L811-L847) handles one issue without a general array scan, and allocates a replacement issue list only when it encounters a draft. | Stepweave represents issues as ordered path/cause groups. Own failure checks and provenance belong at Step boundaries. | Measure one-issue path prepend/flatten specialization against nested collect-all. Test path order, payload identity and multiple issues before use. |

The checked and raw runners should continue to be measured separately.
The same-kernel [single-Result experiment](checked-plan-followup.md) found
that unboxing successful strings was slower than the unchecked boxed control
on the success fixtures. It also bypassed an observable Result check.
There is evidence for prebinding dispatch. The single-final-Result
representation needs further evidence before broadening its scope.

## Per-round protocol

1. Record the pinned source and the single factor being changed. Identify
   which Stepweave semantics can be observed by callers.
2. Run narrow regressions before measuring. Cover custom factories and
   recursive context when changing dispatch. Cover success, fail-fast and
   collect-all where applicable.
3. Compare baseline and candidate packed builds on the same host and Node
   version in isolated processes, rotating their order. Measure construction
   and established-schema execution. Include unrelated controls and check
   packed exports and selective-import size.
4. Run the same [six-adapter suite](../packages/stepweave/test/benchmarks/validators/README.md)
   after a material change. Record the actual artifacts, observations,
   outliers and any unresolved trade-off. Decide which candidate to retain
   before moving to the next factor.

## Round outcomes

### Round 1: context-free child dispatch

Status: retained. The candidate lets only the closed built-in Object and Array
kernels lazily reuse a frozen child-handle map during context-free execution.
Custom factories still receive invocation-local handles, and recursive
execution builds handles bound to its current lexical context. Child Result
checks, projected-failure ownership and public Result shapes are unchanged.

The final paired report compares packed artifacts in isolated processes over
four rotated batches. Established-schema execution improved while construction
remained close to the control:

| Scenario | Baseline ns | Candidate ns | Change |
|---|---:|---:|---:|
| Flat Object success | 3,942.75 | 2,981.25 | -24.4% |
| Flat Object failure | 4,357.25 | 3,210.00 | -26.3% |
| Nested success | 4,495.50 | 3,428.25 | -23.7% |
| Nested failure | 6,197.75 | 4,885.50 | -21.2% |
| Construct flat Object | 141,418.50 | 143,568.00 | +1.5% |

The 100-field fail-first fixture improved from 10,979.25 ns to 531.75 ns
(-95.2%) because the baseline rebuilt all 100 handles before visiting the first
field. This is a warm established-schema result: the candidate still builds
the map on its first context-free execution. Unrelated string and text controls
varied between -3.7% and +4.2%, so they are not attributed to this change.

The exact candidate tarball is
`f17314e092b145669fac70d6024b6eec2dacec6187cde82d2178db5105ab2a8f`.
The final six-adapter run verified all 132 cells. Stepweave's flat and nested
success medians were 3,015 ns and 3,375 ns respectively; Valchecker remained
faster at 570 ns and 575 ns, so this round removes one structural dispatch cost
without closing the remaining leaf and construction gaps. Tree-shaken gzip
size changed by +70 to +121 bytes across the affected bundle cases after the
opt-in registration was separated from pure factory construction.

Evidence: [paired measurements](experiments/valchecker-round-01-child-dispatch.json)
and [six-adapter measurements](experiments/valchecker-round-01-validator-suite.json).

### Round 2: setup-bound projected leaf helpers

Status: retained candidate, subject to the complete consumer and CI checks.
The initial comparison is against the retained Round 1 packed artifact,
not the pre-Round-1 interpreter. In the trusted string and number kernels
each invocation invokes exactly one of the shared success or configured
fail helpers and returns that fresh Result. The fail helper retains the
declared-code check and own-error projector. The executor records whether
the fresh Result was originally a failure before ordinary Result
verification, so rewriting a successful Result in an inherited then
getter still cannot authorize a forged failure. The runtime reference
check, prior Failure identity and pipeline Result checks remain.
A same-named custom factory still uses fresh authoring context and
invocation-local provenance; opt-in is by private factory identity.

Four rotated, isolated packed batches (mean of per-batch medians):

| Scenario | Round 1 ns | Candidate ns | Change |
|---|---:|---:|---:|
| String success | 136.00 | 49.25 | -63.8% |
| String failure | 227.50 | 64.50 | -71.6% |
| Number success | 134.75 | 52.75 | -60.9% |
| Number failure | 223.75 | 65.25 | -70.8% |
| Trim/min success | 493.50 | 360.50 | -27.0% |
| Trim/min failure | 572.25 | 453.75 | -20.7% |
| Flat Object success | 3,091.00 | 2,273.50 | -26.4% |
| Flat Object failure | 3,326.50 | 2,257.50 | -32.1% |
| Nested success | 3,545.25 | 2,904.00 | -18.1% |
| Nested failure | 4,991.25 | 4,346.50 | -12.9% |
| Construct flat Object | 141,418.00 | 145,117.75 | +2.6% |
| Inline transform control | 52.00 | 52.25 | +0.5% |

String/number construction was 13.3%/5.5% faster in this run; the string
baseline contained a high fourth-batch observation. Trim/min construction
changed +0.5%. Selective-import gzip cost was +97 B for string-only,
+106 B for validation-three and +86 B for nested-structure, relative to
the final Round 1 bundle report; inline-only remained unchanged.
These are measurements, not statistical or cross-platform guarantees.

The candidate tarball SHA-256 is
`f9f8e0ab097ac2ca15316551d91db8ebdfb92a8d6dbf10d7c2cd0c3ab0512b1a`.
The six-adapter suite independently verified 132 cells. String success and
failure medians were 53 ns and 78 ns, respectively, versus Valchecker's
11 ns and 34 ns. Flat success was 2,290 ns vs 546 ns; nested success
was 2,945 ns vs 590 ns. The native Result boundary and construction gaps
remain. The specialized executor is opt-in for these two audited kernels
only, not a general bypass for arbitrary custom executors or arbitrary
intrinsic mutation.

Evidence: [paired measurements](experiments/valchecker-round-02-bound-leaf.json)
and [six-adapter measurements](experiments/valchecker-round-02-validator-suite.json).
To reproduce the paired run, extract the packed dist directories as
round1 and candidate, copy the execution cell probe and runner from
experiments, then set BATCHES=4 and SCENARIOS to the report's scenarios.

### Round 3: safe Object output layouts

Status: retained template candidate, subject to complete package and CI
checks. This is a layout experiment, not a change to declared-field or
output semantics. Compared with Round 2, both alternatives still read
each live own field once and skip output writes after the first failure:

- Null-prototype staging: allocate on first success, assign safe own
  fields, then spread into an ordinary output only on full success.
- Lazy own-field template: cache an ordinary object with undefined
  values by the private configured key-array identity in a WeakMap.
  Clone it with spread on first successful field, then assign only
  existing own data properties. The template never stores caller
  values or escapes; each invocation gets fresh output. A weak key
  avoids retaining an otherwise unreachable configured schema.

Both passed the focused Object, strictObject, looseObject and prepared
plan tests (18 tests each), typecheck, lint and bundle checks. The new
reentry regression checks retained outputs and independent writes.
The pinned Valchecker assignment implementation is not directly
transferable because of inherited-setter and prototype-like key
semantics. The template version is the safe specialization that wins.

Four rotated isolated packed batches; relative to Round 2:

| Scenario | Baseline ns | Template ns | Null staging ns |
|---|---:|---:|---:|
| Flat success | 2,249 | 1,687 (-25.0%) | 3,894 (+73.1%) |
| Flat with property reads | 2,282 | 1,761 (-22.8%) | 3,813 (+67.1%) |
| Nested success | 2,929 | 2,549 (-13.0%) | 4,187 (+42.9%) |
| Nested with property reads | 2,900 | 2,535 (-12.6%) | 4,193 (+44.6%) |
| Strict Object success | 4,004 | 3,338 (-16.6%) | 5,650 (+41.1%) |
| Loose Object success | 4,307 | 3,636 (-15.6%) | 5,861 (+36.1%) |
| Wide success with property reads | 28,479 | 24,294 (-14.7%) | 46,273 (+62.5%) |
| Wide fail-last | 23,902 | 24,469 (+2.4%) | 25,376 (+6.2%) |

Reject null staging: its successful workloads consistently regress.
The template-only confirmation repeated four batches and measured
first execution with established code but 256 newly configured schemas
outside each timed loop. It confirmed flat warm success -23.0% and
wide warm success -17.1%, but wide fail-last +4.3%. First flat execution
was 9,501 to 11,639 ns (+22.5%); first wide execution was 55,560 to
60,264 ns (+8.5%). These cold-schema measurements can include GC.
Flat construction was +1.1% in the first run and +3.6% in confirmation,
with variable individual samples. This is a real first-use trade-off:
the template is initialized lazily, so construction and first-failure
do not pay an eager layout cost. The warm improvements justify keeping
the candidate for reused schemas, not a claim of improved one-shot
execution. String-only gzip is unchanged and nested-structure increases
17 bytes, relative to Round 2.

Candidate SHA-256:
`153c0232a8f044b981486530e33aae160319c526d1a2edf0aa265da32bacd713`.
Evidence: [paired comparison and confirmation](experiments/valchecker-round-03-object-output-layout.json)
and [rejected null-staging patch](experiments/valchecker-round-03-null-staging.patch.txt).
The shared paired probe now includes property reads, strict/loose
scenarios and fresh-schema first-execution fixtures.

The [six-adapter suite](experiments/valchecker-round-03-validator-suite.json)
verified all 132 cells. Flat success was 1,673 ns versus 552 ns for Valchecker;
nested success was 2,489 ns versus 580 ns. Failure and construction gaps
remain; these independent suite measurements are not the paired comparison.

### Round 4: issue traversal and deferred failure groups

Status: rejected the runtime candidates; retain the Round 3 implementation
and the two regression tests. Valchecker's single-issue finalization is a
useful source observation, but the equivalent change is not automatically
a win for Stepweave's nested, projected Result semantics.

Three packed alternatives were compared against the retained Round 3
artifact in four rotated isolated batches (192 cells):

- Path-only: destructure the input iterator, create the first prefixed
  issue and map any additional issues. Respect the iterator even if its
  yield count differs from the input array length.
- Group-only: store the first already-projected Object issue group directly
  and allocate a list of groups only when a second failing child needs it.
  Return an already-projected single group without flattening in Object
  and Array; preserve ordered causes and fresh public issues.
- Combined: both changes.

All three passed 24 focused tests, including frozen issues, custom
iterators, and nested Array/Object failures whose single child group
contains multiple causes. Build, typecheck, lint and bundle checks
also passed. Initial mean of per-batch medians, ns/invocation:

| Scenario | Round 3 | Path-only | Group-only | Combined |
|---|---:|---:|---:|---:|
| Flat success | 1,653 | 1,717 (+3.9%) | 1,712 (+3.6%) | 1,765 (+6.8%) |
| Flat one failure | 2,010 | 1,952 (-2.9%) | 1,904 (-5.2%) | 1,868 (-7.1%) |
| Flat multiple failures | 2,231 | 2,147 (-3.8%) | 2,224 (-0.3%) | 2,138 (-4.2%) |
| Nested success | 2,557 | 2,522 (-1.4%) | 2,613 (+2.2%) | 2,596 (+1.5%) |
| Nested failure | 4,220 | 4,135 (-2.0%) | 3,962 (-6.1%) | 3,875 (-8.2%) |
| Array 16 many failures | 2,708 | 2,537 (-6.3%) | 2,515 (-7.1%) | 2,473 (-8.7%) |
| Wide fail-first | 412 | 404 (-1.8%) | 349 (-15.3%) | 325 (-21.0%) |
| Wide fail-last | 24,252 | 24,348 (+0.4%) | 24,180 (-0.3%) | 24,306 (+0.2%) |

The path-only unrelated string failure control was +19.4% in this pass,
so attributing small differences to the source change is unwarranted.
The combined version has a larger successful-flat regression. The
group-only four-batch confirmation (80 cells) subsequently measured
flat success -2.7%, nested success +3.8%, nested failure -4.3%,
array one failure -2.9%, array many failures +5.6%, array success +5.3%,
wide fail-first -15.5%, and construction +0.5%. The string failure
control varied -11.0% in this run. Group-only string-only gzip was
unchanged and nested-structure increased 20 bytes.

The stable benefit is a roughly 63 ns reduction in the 100-field
fail-first fixture, with a smaller nested-failure gain. It is not enough
to justify a recurring nested success regression and inconsistent array
results in the generic interpreter. Do not retain any of these runtime
changes. If fail-fast failure allocation becomes important on a real
workload, test that branch in isolation instead of adding a new
collect-all success-path condition.

Evidence: [192-cell comparison and 80-cell confirmation](experiments/valchecker-round-04-issue-traversal.json),
[path-only patch](experiments/valchecker-round-04-path.patch.txt) and
[combined patch](experiments/valchecker-round-04-combined.patch.txt).
The group-only candidate consists of the two structure-file diffs in the
combined patch, excluding validation-authoring.ts. Use
`git apply --unidiff-zero` against the recorded source commit for the
zero-context patches. The shared cell probe
now includes single- and multiple-failure Array and flat Object fixtures.
Since no runtime candidate was retained, the Round 3 six-adapter report
remains the applicable runtime comparison. The retained package was
rebuilt by the package-smoke check and its tarball SHA-256 was identical
to the Round 3 artifact (153c0232...d713).

### Round 5: private Pipeline configuration record

Status: retained candidate, subject to full package and CI checks. Non-JIT
only. The [construction preflight](valchecker-construction-preflight.md)
isolated setup costs rather than attributing the difference between direct
and fluent workloads to one cause. Valchecker's
[buildInstance](https://github.com/DevilTea/valchecker/blob/38a71630495b4a0f23bcc04d501810cfcd9e7b6c/packages/internal/src/core/core.ts#L1115-L1141)
creates one runtime object with the shared prototype. Stepweave's fluent
builder previously constructed a frozen, owned ordinary Pipeline and
copied all of its own properties to another frozen, owned fluent object.
The ordinary intermediate never escapes.

Separate private configuration from finalization. The temporary property
record remains unfrozen and unregistered; only the actual public Pipeline
or fluent object is frozen and registered. Definition, executor, asStep
closure, snapshot and recursive checks are unchanged. The public fluent
receiver continues to be allocated on each invocation of a native registry
method. Added a regression for native receiver identity, frozen property
descriptors, detached execution, asStep's Definition link and copied
Pipeline rejection. Focused checks: 20 tests, build, typecheck, lint and
bundle. The nested-structure gzip size changed -1 byte; string-only -2 B.

Four rotated batches, exact packed artifacts, 72 construction cells
(mean of per-batch medians in ns/op):

| Scenario | Round 3 | Candidate | Change |
|---|---:|---:|---:|
| step-string | 3239.8 | 3008.6 | -7.1% |
| empty-pipeline | 1109.7 | 861.0 | -22.4% |
| root-string | 6517.3 | 5804.6 | -10.9% |
| root-use-cached | 2378.9 | 1803.9 | -24.2% |
| append-cached | 1145.4 | 914.3 | -20.2% |
| as-step | 1339.2 | 1340.9 | +0.1% |
| direct-flat-steps | 48122.8 | 45449.8 | -5.6% |
| root-flat | 147527.7 | 132138.7 | -10.4% |
| root-flat-cached-shape | 40333.4 | 35158.0 | -12.8% |

The construction improvements on empty, root-use-cached and append-cached
were present in all four batches. Direct string and direct-flat-steps
controls varied -7.1% and -5.6% (one high baseline for direct-flat-steps);
do not attribute those to the change. The as-step control was unchanged.

80 separately measured execution/control cells:

| Scenario | Round 3 | Candidate | Change |
|---|---:|---:|---:|
| string | 52.5 | 54.0 | +2.9% |
| string-failure | 84.8 | 83.0 | -2.1% |
| text | 368.0 | 367.8 | -0.1% |
| flat | 1683.5 | 1682.0 | -0.1% |
| flat-failure | 2227.8 | 2201.3 | -1.2% |
| nested | 2526.3 | 2525.5 | -0.0% |
| nested-failure | 4108.0 | 4163.3 | +1.3% |
| first-flat | 11626.0 | 10619.8 | -8.7% |
| first-wide | 71362.0 | 60677.5 | -15.0% |
| construct-text | 20355.8 | 16491.3 | -19.0% |

Warm execution showed no large change in these cases. Fresh-schema
first-execution observations include GC, not construction timing;
the candidate shows no obvious first-use penalty in this run.

Candidate SHA-256:
12dc857b589f69425e0d61c8df6756950cb0e3d32bd9e97a2bf4986df44882be.
Evidence: [paired measurements](experiments/valchecker-round-05-pipeline-configuration.json),
[construction cell](experiments/construction-decomposition.mjs.txt),
[comparison runner](experiments/construction-comparison-run.mjs.txt);
extract packed dist directories as round3 and parts, copy the two
scripts without .txt suffix and run node construction-comparison-run.mjs
round3 parts.
The execution probe and paired runner are the same as
Round 4 with SCENARIOS set to the report's execution scenarios.

The [six-adapter suite](experiments/valchecker-round-05-validator-suite.json)
independently verified 132 cells. Stepweave construction medians were
17,278 ns (trim/min), 144,785 ns (flat-10), and 107,015 ns (nested),
versus Valchecker's 664, 4,048, and 2,688 ns respectively. Relative to
the independent Round 3 suite, trim/min and nested construction improved
while flat-10 was essentially unchanged. The latter did not independently
reproduce the paired root-flat construction gain; the suite has a
different registry and returns a runner wrapper rather than a schema.
Do not treat changes between independent suite runs as isolated causal
effects. The paired cached-step and empty-builder improvements justify
retaining the private-record change, not a claim that the full flat
workload is now competitive. Warm flat and nested success medians were
1,710 and 2,498 ns.

### Round 6: guarded root dispatch

Status: retained candidate, subject to full package and CI checks. Non-JIT
only. Valchecker's [root instance and prototype dispatch](https://github.com/DevilTea/valchecker/blob/38a71630495b4a0f23bcc04d501810cfcd9e7b6c/packages/internal/src/core/core.ts#L1168-L1196)
start with a configured empty schema and append runtime steps. Stepweave's
registry root is not itself executable, and its native entries may observe
or retain a fresh empty Pipeline receiver. Do not change that contract.

The normalized auto-factory entries now retain the private factory
reference. Only these generated root methods and root.use can append
a configured Step directly without constructing a discarded empty
Pipeline. The framework still verifies factory and Step ownership, mode,
recursive context and nested Pipeline conversion. Native entries and
inline helpers keep the original path. Since the shared fluent prototype
is inspectable, the optimization checks that its prototype is null and
that no public Pipeline field names have been added; otherwise it falls
back to the old empty-receiver path. Do not freeze or change the
shared prototype as part of this optimization.

Focused build, 22 tests, typecheck, lint and bundle checks passed.
New regressions cover factory invocation count, reentry, thrown exception
identity, sync/async roots, owned Pipeline conversion and observable
prototype setter writes. These are in addition to Round 5 receiver tests.

Four rotated batches, 96 isolated construction cells (ns/op):

| Scenario | Round 5 | Candidate | Change |
|---|---:|---:|---:|
| step-string | 3097.9 | 3177.6 | +2.6% |
| empty-pipeline | 865.4 | 865.8 | +0.1% |
| root-string | 5879.4 | 4902.9 | -16.6% |
| root-use-cached | 1902.4 | 968.5 | -49.1% |
| root-use-pipeline | 3102.6 | 2359.9 | -23.9% |
| native-root | 1898.0 | 1938.1 | +2.1% |
| create-root | 7666.0 | 7977.4 | +4.1% |
| append-cached | 909.0 | 902.0 | -0.8% |
| as-step | 1325.0 | 1317.2 | -0.6% |
| direct-flat-steps | 49729.2 | 47622.9 | -4.2% |
| root-flat | 127331.8 | 118288.9 | -7.1% |
| root-flat-cached-shape | 35666.0 | 32999.6 | -7.5% |

Root cached use improves by about 934 ns; the initial root creation
cost increases about 311 ns (+4.1%), and native-root varied +2.1%.
The initialized registry is normally reused. The direct-flat-steps
control again contains a high baseline observation; do not attribute
unrelated control differences to the root change. Gzip size is +115 B
string-only, +123 B nested-structure, +128 B inline-one, +120 B all-public
relative to Round 5. Selective import checks still pass.

88 separately measured execution/control cells:

| Scenario | Round 5 | Candidate | Change |
|---|---:|---:|---:|
| string | 53.3 | 52.3 | -1.9% |
| string-failure | 76.0 | 75.8 | -0.3% |
| text | 363.3 | 366.5 | +0.9% |
| flat | 1753.8 | 1711.5 | -2.4% |
| flat-failure | 2183.3 | 2222.3 | +1.8% |
| nested | 2526.3 | 2520.3 | -0.2% |
| nested-failure | 4206.3 | 4128.8 | -1.8% |
| first-flat | 10930.0 | 10729.0 | -1.8% |
| first-wide | 70897.8 | 64353.8 | -9.2% |
| construct-text | 16613.3 | 15462.8 | -6.9% |
| construct-flat | 125421.3 | 110471.8 | -11.9% |

Warm execution is broadly stable. The first-wide control includes a
104 us outlier in the baseline; its -9.2% difference is not a causal
first-execution claim. Two construction fixture formulations (root-flat
and construct-flat) improved 7.1% and 11.9%; trim/min improved 6.9%.
Keep construction and execution separate.

Candidate SHA-256:
b59994105553c4b5c5944174c951b0f31fc449c483a6b86fdb2a4961035a25ca.
Evidence: [paired measurements](experiments/valchecker-round-06-root-dispatch.json).
The construction probe now covers native-root, create-root and
root-use-pipeline; run the same comparison runner with SCENARIOS set
to the report's construction cases and packed dist folders parts and root.
The shared execution cell and runner remain unchanged.

The [six-adapter suite](experiments/valchecker-round-06-validator-suite.json)
verified 132 cells. Stepweave construction medians for trim/min,
flat-10 and nested were 16,294, 100,075 and 100,337 ns, compared
with Valchecker's 655, 4,067 and 2,666 ns. The independent Round 5
flat-10 construction observation was 144,785 ns; the difference
exceeds the paired construction effect and is not a causal estimate.
Warm flat and nested success were 1,742 and 2,509 ns versus Valchecker
532 and 593 ns. These results still show large interpreter construction
and execution gaps; continue non-JIT experiments.

### Rounds 7–8: configured-Step ownership and child normalization

Status: both candidates rejected. The first changes only local factory-frame
ownership, keeping the first Step identity and allocating an extra WeakSet
only for additional Steps. The second changes only the child snapshot: it
reuses the snapshot's own-key order and skips normalization of an empty
private map, without sharing public Definition children or execution
handles. Both preserve arbitrary custom factory behavior and lexical
reference checks. The second candidate follows Valchecker's setup-time
key enumeration and child snapshot precedent; Stepweave's stronger
public metadata and ownership boundaries remain intact.

[Preflight profiles and the first Round 7 observation](valchecker-step-construction-preflight.md)
identify the tested factors. The first temporary artifacts were lost; both
original Round 6 and Round 7 tarballs were rebuilt byte-identically. An
independent three-variant ablation measured four rotated isolated batches
of each of 12 construction and 11 execution scenarios (276 cells). These
are mean process medians in ns/op; positive deltas mean more time.

| Construction | Round 6 | Round 7 | Delta | Round 8 | Delta |
|---|---:|---:|---:|---:|---:|
| Direct string | 3200.1 | 3574.8 | +11.7% | 3465.3 | +8.3% |
| Direct number | 3272.9 | 3774.1 | +15.3% | 3463.1 | +5.8% |
| Multiple Steps | 10043.4 | 10121.6 | +0.8% | 8165.7 | -18.7% |
| Fluent string | 4914.6 | 4953.2 | +0.8% | 4837.9 | -1.6% |
| Direct flat Object | 46292.5 | 48546.1 | +4.9% | 43627.5 | -5.8% |
| Fluent flat Object | 118655.0 | 117383.4 | -1.1% | 122536.7 | +3.3% |
| Cached shape | 33500.9 | 31658.2 | -5.5% | 33072.0 | -1.3% |
| Construct text (alternate) | 15650.8 | 16261.3 | +3.9% | 15074.0 | -3.7% |
| Construct flat (alternate) | 124092.0 | 116277.0 | -6.3% | 117671.8 | -5.2% |

Round 7's direct primitive regression reproduced the original result;
its earlier fluent gain did not reproduce. Round 8 improves the multiple
Step custom fixture and direct flat composition but direct string
regressed in all four pairs; root-flat also regressed in all four pairs.
The alternate flat construction fixture improved, so a broad structural
gain cannot be attributed confidently to either change. The warm runtime
controls varied approximately -3.8% to +3.8%. First execution controls
were noisy; Round 8 first-wide averaged +20.8%, not a causal proof.
Neither reduces the central costs reliably enough to adopt. Avoid
combining the rejected factors with later experiments.

Four regression tests remain: arbitrary current-frame Step identity,
reentrant getter/throw/stale rejection, own enumerable child key order
and getter snapshot, and fresh frozen public empty metadata and handles.
The exact candidate source and all re-run samples are retained:
[Round 7 patch](experiments/valchecker-round-07-frame-candidate.patch.txt),
[Round 8 patch](experiments/valchecker-round-08-children-candidate.patch.txt),
[three-variant ablation](experiments/valchecker-round-07-08-configured-step-ablation.json).
Reproduce from Round 6 using the two patches separately (both use
unified-zero context), build and extract root/frame/children dist, then
use the updated construction probe and existing execution cell/runner.
The report includes every cell and the three exact tarball hashes.
No six-adapter rerun is needed for the rejected runtime patches: the
retained runtime is unchanged.

### Round 9: fixed-shape Definition construction

Status: retained candidate; full local check and six-adapter verification passed.
Valchecker's runtime instance initializes the fixed fields in a predictable
shape. Stepweave must retain optional own keys rather than unconditionally
adding undefined fields. For Definitions without evidence, dependent
metadata or cases, a fixed literal avoids constructing metadata through
conditional spreads. The optional path preserves its exact public order,
presence, own property descriptors, evidence getter count and freeze
semantics. Each Definition, params and children snapshot remains fresh
and frozen; no runtime association or verification is bypassed.

The first four rotated paired batches (96 construction and 88 execution
cells) showed multi-Step factory -47.0%, fluent string -15.7%, fluent flat
-16.4%, direct string -8.3% and direct number -21.2% construction time.
Direct-flat was +13.1%; samples exhibited large GC-sensitive timing
variation. Established-schema execution varied from -6.4% (string
success) to +4.2% (string failure), and nested success +1.0%. No changes
to the execution algorithm were introduced. First-wide -41.1% is noisy
and is not an attributed runtime gain. An alternate trim/min and flat
construction fixture improved -12.2% and -12.8% in all four pairs.

An independently repeated, longer construction experiment (500 ms warmup,
five 150 ms samples, 4 rotated process pairs, 64 cells) measured:

| Scenario | Round 6 ns | Candidate ns | Change |
|---|---:|---:|---:|
| step-string | 3718.5 | 2374.8 | -36.1% |
| step-number | 3507.0 | 2520.4 | -28.1% |
| multiple-steps | 8565.2 | 5371.6 | -37.3% |
| root-string | 5223.7 | 3858.6 | -26.1% |
| direct-flat-steps | 42379.4 | 37524.7 | -11.5% |
| root-flat | 99168.0 | 76856.9 | -22.5% |
| root-flat-cached-shape | 25526.3 | 25220.9 | -1.2% |
| root-use-cached | 973.8 | 965.1 | -0.9% |

Direct string, number, multi-Step and fluent flat improved in all four
longer pairs. The direct-flat construction result remains mixed (one
longer pair +23.1%, three -15.1% to -32.8%), so monitor this workload.
The root-string longer run also had one +6.3% pair; its short run
improved in all four. The cached-shape and cached-Step controls were
near parity in the longer run. These are paired observations on one
host, not universal speedup guarantees.

The measured artifact SHA-256 is
`d712c59ee4156b2a800027aa816fc6f141fff1b0fe171a824c0ddd4a8a98e55e`.
All seven public declaration files are byte-identical to Round 6.
New tests verify Definition identity, fresh frozen params and children,
exact ordinary/dependent field order and descriptors, and the evidence
getter's existing two-read behavior. Existing case, recursive,
ownership and async contracts remain covered. The probe accepts
WARMUP_MS and SAMPLE_MS without changing old defaults.
[Paired samples and longer confirmation](experiments/valchecker-round-09-fixed-definition.json).

The [six-adapter suite](experiments/valchecker-round-09-validator-suite.json)
verified all 132 cells against the exact candidate. Stepweave construction
medians were 14,815 ns (trim/min), 87,125 ns (flat) and 81,402 ns (nested),
versus 16,294, 100,075 and 100,337 ns in the independent Round 6 suite.
Same-fixture differences of -9.1%, -12.9% and -18.9% are corroborating
observations, not paired causal estimates. Valchecker measured 668,
4,084 and 2,693 ns: the remaining configuration gaps are 22.2x, 21.3x
and 30.2x respectively. Warm flat success was 1,853 ns (+6.4% versus the
independent Round 6 run, compared with -2.7% in the paired probe);
monitor this variation rather than asserting a warm execution speedup.
String, nested and flat warm-success medians remain several-fold slower
than Valchecker. The suite retains native Results and verifies outputs
and ordered failure paths; it does not equate every library's metadata.

The selective-import bundle checks passed. Compared with the Round 6
[CI engineering report](https://github.com/DevilTea/stepweave/actions/runs/48905337345),
string-only grew 73 B gzip, validation-three 65 B, nested-structure
74 B, all-public 62 B, and inline-only remained byte-identical in size.
The full bundle observations are kept with the paired report.

Full local pnpm check passed: 353 runtime tests, 33 public type scalability
fixtures, 106 generated and 13 handwritten packed documentation examples,
consumer contracts, docs build and bundle checks. The exact package-smoke
tarball matched the measured SHA-256. An initial lint failure in the
recovered Round 7 profile JSON was corrected by indentation-only
serialization (parsed values unchanged); the entire check was rerun.

### Round 10: cached reference checks and direct nested Pipeline children

Status: retained candidate; full local check and six-adapter verification passed.
The Round 10 profile of warm flat execution showed `requireExecutionReference`
at about 5% of self time, even though almost every node has no free
recursive reference. A configured node's unresolved binding is recorded once
in `initializeReferences` and never changes afterwards, and executors become
reachable only after that initialization. Factor A
(`internal/references.ts` `checkExecutionReference`, `internal/core.ts` and
`internal/pipeline.ts` executors) lets each executor resolve the binding on
first use and skip later `freeReferences` lookups when the node has none. A
node that has a binding still checks the context id and `liveContexts` on
every call, so escaped references and child handles keep failing.

Factor B follows Valchecker's setup-time child capture. A nested synchronous
Pipeline Step now records its Pipeline executor next to its runtime record
(`rememberRuntime`), and `createSyncProjectChildrenExecutor` captures it
when building the child handle map. For a fresh successful value,
`run(success(value), context)` and `direct(value, context)` perform the
same reference check and the same Pipeline execution, so each handle calls
`direct` and still passes the Result through `verifyResult`. Async
Pipelines, opaque Steps and incoming failures keep the existing path.

Two new recursive tests cover repeated bound and unbound executions in
both orders (leaked reference, partial Object, Array child and wrapped
Step), and a projected multi-child factory whose children are nested
Pipelines that contain the reference, including escaped child handles.
They pass on the base commit, and each fails against a deliberately
broken variant (A: stop checking after one bound execution; B: drop the
execution context on the direct path). The existing case, ownership,
projection and multi-child ordering tests are unchanged and pass. A
differential run over recursive, flat and nested success and failure
inputs produced byte-identical Results for base and candidate.

The paired experiment ran on a 4 vCPU cloud VM (Node 24.20.0), not the
Ryzen host of earlier rounds, with 15 rounds rotating base, an identical
base copy as a control, and the candidate (495 process cells):

| Scenario | Base ns | Control | Candidate | Change | Faster rounds |
|---|---:|---:|---:|---:|---:|
| string | 49.0 | +0.8% | 27.6 | -43.6% | 15/15 |
| string-failure | 75.1 | +3.5% | 57.1 | -24.0% | 15/15 |
| trim-min | 300.8 | -1.8% | 257.3 | -14.5% | 15/15 |
| trim-min-failure | 416.1 | -0.7% | 363.6 | -12.6% | 12/15 |
| flat-10 | 1533.5 | +1.4% | 1137.3 | -25.8% | 15/15 |
| flat-10-failure | 2303.5 | -3.5% | 1909.1 | -17.1% | 15/15 |
| nested-array | 2550.4 | -1.0% | 2023.5 | -20.7% | 15/15 |
| nested-array-failure | 4860.3 | +3.1% | 4449.6 | -8.4% | 14/15 |
| construct-trim-min | 17731.9 | +1.6% | 18054.7 | +1.8% | 7/15 |
| construct-flat-10 | 91367.5 | -0.0% | 90343.8 | -1.1% | 5/15 |
| construct-nested-array | 87138.6 | +4.4% | 90896.5 | +4.3% | 4/15 |

An earlier separate pass measured B on top of A at -9.5% for flat success
and -11.3% for flat failure, with string unchanged. Construction medians
stay within the control's spread, but the candidate was faster in only
5/15 and 4/15 flat and nested rounds; B adds one runtime-record lookup per
child at configuration. Treat construction as unchanged but watched.
[Paired samples, controls and bundle deltas](experiments/valchecker-round-10-reference-and-direct-child.json),
measured with the [cell and rotation harness](experiments/valchecker-round-10-paired-cell.mjs.txt).

The [six-adapter suite](experiments/valchecker-round-10-validator-suite.json)
verified all 132 cells against the exact candidate on the same VM. Warm
Stepweave success medians were 30 ns (string), 244 ns (trim/min), 1,058 ns
(flat) and 1,775 ns (nested), against 55, 276, 1,424 and 2,234 ns in the
same-host Round 9 suite. Valchecker measured 441 ns and Valibot 442 ns for
flat success, so a several-fold warm gap remains on structures. Stepweave
construction medians were 15.3, 82.9 and 82.6 microseconds against
Valchecker's 7.3 microseconds for flat. These are same-host observations,
not a parity claim.

The measured artifact SHA-256 is
`f4350d845f3383cb9f5f41f82515150c350c7d65fb60c9bfaa5a2399bc33794d`.
Compared with Round 9, selective-import bundles grew 64 B gzip
(inline-one) to 217 B (all-public). Full local pnpm check passed.

### Rounds 11 and 12: verified Results are not verified again

Status: both retained; full local check and six-adapter verification passed.
After Round 10 the warm flat profile still spent about 16% of self time in
`verifyResult`. Valchecker's object step calls each property executor and
uses its Result as is. A Stepweave field of a fluent Object verified the
same Result three times: in the bound leaf executor, again in the
one-step Pipeline executor, and again in the projected child handle.
Every owned synchronous runtime already verifies the Result it produces:
the leaf, bound leaf and structural executors, the generic configured
run, inline Steps through `completeResult`, the nested Pipeline Step and
the recursive binding and reference. Each also returns a verified
incoming failure unchanged. Only the user callback boundary needs the
check, and it keeps it.

Round 11 (`makeProjectChildHandles` in `internal/core.ts`) stops verifying
the Result of a direct nested synchronous Pipeline executor in projected
child handles. Round 12 (`createPipelineExecutor` in
`internal/pipeline.ts`) stops verifying the Result of each owned run in a
synchronous Pipeline, which only ever passes `success(input)` or the
previous run's Result. Asynchronous Pipelines still verify each awaited
Result, and opaque child handles still verify.

A new test places a malformed or thenable callback Result at every
position of one-, two- and three-step Pipelines, for inline Steps,
own-policy factory leaves, recovery and raw Steps. It passes on the base
commit, and it fails when the inline Steps' or the own leaf executor's
check is removed, which shows where the remaining check lives. A second
test covers malformed and thenable Results from nested Pipeline and
opaque children of Object and Array. A differential run produced
byte-identical Results for base and candidate.

Each round was measured against its own base with an identical base copy
as a control (12 rounds, 396 process cells each):

| Scenario | Round 11 change | Faster rounds | Round 12 change | Faster rounds |
|---|---:|---:|---:|---:|
| string | -0.1% | 6/12 | -31.4% | 12/12 |
| string-failure | +0.6% | 5/12 | -20.6% | 11/12 |
| trim-min | -1.4% | 7/12 | -14.1% | 12/12 |
| trim-min-failure | -1.6% | 6/12 | -9.3% | 12/12 |
| flat-10 | -6.2% | 12/12 | -12.2% | 11/12 |
| flat-10-failure | -7.2% | 10/12 | -9.9% | 11/12 |
| nested-array | -5.8% | 11/12 | -14.1% | 12/12 |
| nested-array-failure | -0.2% | 6/12 | -8.9% | 11/12 |
| construct-trim-min | -7.1% | 6/12 | +8.6% | 1/12 |
| construct-flat-10 | -1.2% | 6/12 | -0.7% | 6/12 |
| construct-nested-array | +1.6% | 4/12 | +2.9% | 5/12 |

Controls moved between -6.0% and +4.3%. The Round 12 trim/min construction
result was rechecked with two copies of each candidate over 16 rounds:
the copies of one build differed by more than the builds did, and a
direct 12-round main versus Round 12 run measured +3.6% (control +4.0%),
-0.8% and -6.0%. Construction is treated as unchanged.
[Paired samples, controls and rechecks](experiments/valchecker-round-11-12-verified-results.json).

The [six-adapter suite](experiments/valchecker-round-12-validator-suite.json)
verified all 132 cells against the exact candidate. This unpaired run was
slower across adapters than the Round 10 run on the same VM (Valchecker
flat construction 8.5 versus 7.3 microseconds, Valibot flat success 482
versus 442 ns), and the two Stepweave flat construction batches differed
by 19%, so use the paired results above for attribution. Warm Stepweave
success medians were 25.5 ns (string), 224 ns (trim/min), 979 ns (flat)
and 1,842 ns (nested). Valchecker measured 13.6, 44.0, 514 and 512 ns.

The measured artifact SHA-256 is
`6bcd17ff1f2d71a4fbaa28add1ea5f5c0456e9f21bea5645833a2c85741bbec1`.
Selective-import bundles changed by -5 to +1 B gzip. Full local pnpm check
passed with 357 runtime tests.

### Round 13: setup-bound helpers for trim and minLength

Status: retained; full local check and six-adapter verification passed.
Round 2 bound the helper context of trusted projected leaves such as
`string`, but `trim` (own policy) and `minLength` (project policy) still
used the generic leaf wrapper, which builds a fresh helper context and
`fail` closure on every call. Valchecker's steps close over their helpers
once at setup.

`trim` and `minLength` now register with `bindInternalLeafHelpers`. A new
`createBoundOwnLeafExecutor` in `internal/core.ts` serves own-policy
kernels: it shares only the `success` and `fail` helpers, still verifies
the kernel Result and still requires a declared failure code.
`minLength` uses the existing bound projected executor. Binding is keyed
by operation identity, so a custom factory with the same name keeps the
generic wrapper.

A new test checks the incoming failure identity, the trimmed output, the
exact `notMinLength` failure, `forInput` and fluent chains, and that a
custom factory named `trim` gets a fresh helper context, `children` and
`fail` on every call. It fails when binding is keyed by operation name
instead of identity. A differential run produced byte-identical Results
for base and candidate.

Measured against main with an identical main copy as a control (12
rounds, 396 process cells):

| Scenario | Change | Faster rounds | Control change |
|---|---:|---:|---:|
| string | -0.1% | 5/12 | -1.3% |
| string-failure | -1.7% | 7/12 | -2.8% |
| trim-min | -42.1% | 12/12 | -2.2% |
| trim-min-failure | -53.1% | 12/12 | +2.9% |
| flat-10 | -1.9% | 9/12 | -2.5% |
| flat-10-failure | 0.0% | 4/12 | -3.8% |
| nested-array | -24.0% | 12/12 | +3.2% |
| nested-array-failure | -18.1% | 12/12 | +1.6% |
| construct-trim-min | -14.1% | 12/12 | -2.8% |
| construct-flat-10 | +0.8% | 5/12 | +2.8% |
| construct-nested-array | +1.8% | 6/12 | +0.5% |

Only the workloads that call `trim` or `minLength` moved. Construction of
the trim/min chain was also faster; that cause was not isolated.
[Paired samples and control](experiments/valchecker-round-13-bound-trim-minlength.json).

The [six-adapter suite](experiments/valchecker-round-13-validator-suite.json)
verified all 132 cells against the exact candidate. Warm Stepweave success
medians were 22 ns (string), 119 ns (trim/min), 855 ns (flat) and
1,280 ns (nested). Valchecker measured 13, 39, 475 and 506 ns in the same
run. Stepweave failure medians were 37, 134, 1,477 and 3,213 ns;
Valchecker measured 31, 45, 562 and 1,241 ns.

The measured artifact SHA-256 is
`9e91950c790d6b236e9a6131797a9fcea697a7d9edc9959cfddef7944e60a998`.
The new executor is shared code, so selective-import bundles grew by 55
to 72 B gzip, except the inline-only bundle, which is unchanged. Full
local pnpm check passed with 358 runtime tests.

### Round 14: setup-bound failure helpers for Object and Array

Status: rejected; the runtime remains the Round 13 version. The built-in
Object and Array kernels opt in to `reuseInternalChildHandles` and return
exactly one fresh Result minted by `success`, `fail` or `failWith`. The
candidate bound those two failure helpers once per executor and replaced
the per-call `observed` WeakSet with the minted-before-verification check
that bound leaves already use. Custom multi-child kernels kept per-call
provenance. A second variant moved the trusted path to its own executor
and created the helpers on its first call. Both passed all 358 runtime
tests and produced byte-identical Results.

Failure paths improved: in the 20-round run, flat failure was 11.2%
faster (15/20) and nested failure 12.4% faster (16/20), with the control
within 5%. Nested Array construction was slower in four of five runs
for both variants. A 30-round construction run measured +7.8% and +7.4%
against a control at -0.9%. The cause was not found; trim/min
construction, which does not reach this code, also moved by +4% to +11%,
so code layout may be involved. Construction is the largest remaining
gap, so the candidate is not adopted.
[Candidate patch](experiments/valchecker-round-14-candidate.patch.txt),
[all runs](experiments/valchecker-round-14-bound-structural-helpers.json).

### Round 15: implementation source in the runtime record

Status: retained; full local check and six-adapter verification passed.
A construction profile of the flat Object on main attributed about 29%
of self time to garbage collection and about 25% to private WeakMap and
WeakSet registration (`rememberRuntime`, `rememberPipeline` and
ownership checks). Each configured factory Step also stored its callback
in a separate `implementationSources` WeakMap, as a freshly frozen
`{ execute }` object, only for `getImplementationSource`.

The callback now lives in the frozen runtime record that `rememberRuntime`
already creates for the same Definition. Factory Steps store the
`execute` callback, case factories a frozen copy of their handlers,
selected cases their handler and inline Steps their function.
`getImplementationSource` builds the same frozen name-to-source map on
each call, and Pipeline wrapper Definitions still have none. Each
configured Step now makes one private association instead of two.

A new test reads sources for an own factory, a case factory's union and
selected views, an inline Step and a nested Pipeline Step. It passes on
main and fails when the selected-case or inline source is dropped.

Measured against main with identical copies of both builds (24 rounds):

| Scenario | Candidate | Candidate copy | Main copy |
|---|---:|---:|---:|
| construct-trim-min | -14.7% (20/24) | -14.8% (20/24) | -3.9% (11/24) |
| construct-flat-10 | -0.7% (14/24) | -0.5% (14/24) | +2.6% (12/24) |
| construct-nested-array | -10.9% (22/24) | -13.6% (19/24) | +4.3% (9/24) |

A 12-round run over warm execution scenarios showed no change beyond the
control, which moved by up to 17% on this VM.
[Paired samples](experiments/valchecker-round-15-runtime-record-source.json).

The [six-adapter suite](experiments/valchecker-round-15-validator-suite.json)
verified all 132 cells. This unpaired run was slow and noisy for every
adapter (Zod classic flat construction 23.7 versus 18.8 microseconds in
the Round 13 run), so use the paired results for attribution. Stepweave
construction measured 13.2, 118 and 88.8 microseconds for trim/min, flat
and nested; Valchecker measured 1.2, 8.6 and 5.3.

The measured artifact SHA-256 is
`39aa2d825cb8902e46702711f27ac30d783b4a801572f4e77dea9fe8175e6cb0`.
Selective-import bundles changed by -20 to +1 B gzip. Full local pnpm
check passed.

### Round 16: private brand for Pipeline ownership

Status: retained; full local check and six-adapter verification passed.
After Round 15, a line-level construction profile still placed about 7%
of self time on `ownedPipelines.add`, the WeakSet that records every
built Pipeline, including each intermediate fluent Pipeline. Garbage
collection, which also scans weak tables, took about 25%.

Pipeline ownership is now a private class field stamped on the Pipeline
object just before it is frozen (`PipelineBrand` in `internal/core.ts`).
`isOwnedPipeline` checks the brand with `#pipeline in value` after
rejecting primitives. Like WeakSet membership, the brand cannot be
forged, is not copied by spread, is not inherited through
`Object.create` and is not visible through a Proxy. It adds no own key,
so `Reflect.ownKeys` of a Pipeline is unchanged. Step ownership and the
runtime records still use their weak tables.

A new test checks fluent and functional Pipelines: they stay frozen,
keep the same own keys, are accepted as Object children, and a Proxy or
an `Object.create` heir of either is rejected without reading through
the Proxy. Primitive children still throw. The test passes on main and
fails when ownership is decided by property names.

Measured against main with an identical main copy (16 rounds):

| Scenario | Change | Faster rounds | Main copy |
|---|---:|---:|---:|
| construct-trim-min | -15.7% | 15/16 | -4.8% |
| construct-flat-10 | -12.0% | 14/16 | -0.8% |
| construct-nested-array | -8.2% | 13/16 | +4.4% |
| string | -3.2% | 10/16 | -2.4% |
| flat-10 | +1.3% | 9/16 | 0.0% |
| nested-array | +2.0% | 9/16 | +2.1% |

[Paired samples](experiments/valchecker-round-16-pipeline-brand.json).
The [six-adapter suite](experiments/valchecker-round-16-validator-suite.json)
verified all 132 cells; this unpaired run was noisy (Stepweave nested
success 2,142 ns against about 1,200 ns in paired runs), so use the
paired results for attribution. The measured artifact SHA-256 is
`6f32342e6a26965a8616cef960ee3717b525e8485eef66bae706b64de31264a8`.
The brand classes add 76 to 88 B gzip to selective-import bundles. Full
local pnpm check passed.

### Round 17: private brand for Step ownership

Status: rejected; the runtime remains the Round 16 version. A line-level
profile put about 5% of construction self time on `ownedSteps.add`. The
candidate replaced the `ownedSteps` WeakSet with a private brand that
`rememberRuntime` stamps before freezing each Step; its callers stopped
freezing Steps themselves, and the stamp is skipped when a shared case
or dependent view is registered again. A new test (not kept) checked
factory, dependent, case, inline, nested Pipeline and recursive Steps,
and failed for a brand decided by property names or one stamped twice.

Two paired runs did not separate the candidate from an identical copy
of the base: 16 rounds over construction and warm execution, then 24
construction rounds (trim/min -9.3% in 16/24 against the copy at -4.8%
in 13/24; flat -0.6% and nested -13.5% with the copy at -2.7% and
-11.6%). Round 18 removes the larger table first; this one can be
measured again afterwards.
[Candidate patch](experiments/valchecker-round-17-candidate.patch.txt),
[paired samples](experiments/valchecker-round-17-step-brand.json).

### Round 18: private runtime slot on Definitions

Status: retained; full local check and six-adapter verification passed.
The same profile put about 11% of construction self time on one line,
`runtimeReferences.set`, which records every configured Definition's
runtime in a WeakMap. A microbenchmark on this host made 2 million fresh
frozen objects in 63 ns each, 714 ns with a WeakSet entry, 1,122 ns with
a WeakMap entry and 86 ns with a private brand; most of the weak-table
cost is garbage collection of ephemeron entries.

Each Definition that can register a runtime is now built with
`freezeDefinition`, which stamps an empty private `#runtime` slot
(`RuntimeSlot` in `internal/core.ts`) and then freezes the Definition.
`rememberRuntime` fills the slot once; freezing does not affect private
fields. Reading the slot rejects primitives, and an object without a
slot reads as unregistered, exactly as a WeakMap miss did. Factory,
selected-case, inline, nested Pipeline and recursive binding and
reference Definitions use the helper. The slot cannot be read, forged or
copied from outside, a Proxy, `Object.create` heir or spread copy has
none, and own keys are unchanged. Step ownership still uses its WeakSet.

A new test checks that the Definitions of factory, dependent, case,
selected-case, inline, nested Pipeline and recursive Steps stay frozen
with the same own keys, resolve their run and operation, and that a
Proxy (no traps fire), heir or spread copy resolves no runtime,
operation or implementation source. It passes on main and fails when
the slot is read through the prototype or stored under a symbol key.

Measured against main with an identical main copy (16 rounds):

| Scenario | Change | Faster rounds | Main copy |
|---|---:|---:|---:|
| construct-trim-min | -54.6% | 16/16 | -13.6% |
| construct-flat-10 | -49.7% | 16/16 | -5.3% |
| construct-nested-array | -49.7% | 16/16 | +0.9% |
| string | -33.2% | 10/16 | -13.6% |
| flat-10 | -11.4% | 8/16 | -24.8% |
| nested-array | -4.4% | 8/16 | +10.7% |

Warm execution does not change beyond the control.
[Paired samples](experiments/valchecker-round-18-runtime-slot.json).
The [six-adapter suite](experiments/valchecker-round-18-validator-suite.json)
verified all 132 cells; in this unpaired run Stepweave construction
measured 9.6, 61.3 and 75.3 microseconds for trim/min, flat and nested,
against 1.3, 7.3 and 5.5 for Valchecker. The measured artifact SHA-256
is `a7729bf7a5d174b7713aab8d88c819eec251d3793b27812c46cdf47c97ac9252`.
The slot adds about 130 B gzip to selective-import bundles. Full local
pnpm check passed.

### Round 19: private brand for Step ownership, after Round 18

Status: retained; full local check and six-adapter verification passed.
This repeats the Round 17 candidate on top of Round 18. With the runtime
WeakMap gone, `ownedSteps` was the last weak table written for every
configured Step. `rememberRuntime` now stamps a private `#step` brand
(`StepBrand` in `internal/core.ts`) and then freezes the Step, so its
callers pass unfrozen Steps; a shared case or dependent view that is
registered again is not stamped twice. `requireOwnedStep` checks the
brand after rejecting primitives. As with Pipelines, a Proxy, an
`Object.create` heir or a spread copy has no brand, and own keys are
unchanged.

A new test checks factory, dependent, dependent view, case, union view,
selected-case, inline, nested Pipeline and recursive Steps: each is
frozen with unchanged own keys and accepted, the union and dependent
views are the same object on every call, and a Proxy (no traps fire) or
heir is rejected. It passes on main and fails when ownership is decided
by property names or the brand is stamped twice.

Measured against Round 18 with an identical copy of it (16 rounds):

| Scenario | Change | Faster rounds | Round 18 copy |
|---|---:|---:|---:|
| construct-trim-min | -9.8% | 15/16 | +2.4% |
| construct-flat-10 | -13.4% | 16/16 | +4.3% |
| construct-nested-array | -13.2% | 15/16 | +1.8% |
| string | +0.1% | 7/16 | +1.8% |
| flat-10 | -2.5% | 12/16 | -0.4% |
| nested-array | +3.2% | 6/16 | +2.1% |

Round 17 could not show this gain while the larger runtime WeakMap
dominated the garbage-collection cost.
[Paired samples](experiments/valchecker-round-19-step-brand.json).
The [six-adapter suite](experiments/valchecker-round-19-validator-suite.json)
verified all 132 cells; in this unpaired run Stepweave construction
measured 7.0, 59.0 and 58.6 microseconds for trim/min, flat and nested,
against 1.4, 8.5 and 5.9 for Valchecker. The measured artifact SHA-256
is `3001f6883f4cebf73230f14bfc51f4df46a7c0c6c859fafb29c420c0cdb19a3f`.
Bundles changed by -1 to +11 B gzip. Full local pnpm check passed.

### Round 20: shared private empty child records

Status: retained; full local check and six-adapter verification passed.
After Round 19, garbage collection fell from about 25% to 4% of
construction self time, and `step` itself rose to 29%. Most of that was
child handling that every leaf Step still paid: a spread copy of absent
children, `Reflect.ownKeys`, `Object.fromEntries`, a freeze and a
second `Reflect.ownKeys`, about 15% of self time in total.

When `arg.children` is absent or null, `step` now uses one private
frozen empty child map and role list shared by all such Steps. The
getter is still read once, in the same order, and any other value takes
the original path. Public `definition.children` stays a fresh frozen
array, as an existing test requires, and execution handles stay fresh
per call. A new test configures a Step whose `children` getter returns
`undefined`, `null` or `{}`, and checks one read, a fresh frozen empty
`definition.children`, and an empty handle map at run time. It passes
on main and fails when the getter is read twice.

Measured against main with an identical main copy (16 rounds):

| Scenario | Change | Faster rounds | Main copy |
|---|---:|---:|---:|
| construct-trim-min | -22.1% | 15/16 | -0.6% |
| construct-flat-10 | -12.6% | 13/16 | -2.1% |
| construct-nested-array | -11.1% | 14/16 | -3.4% |
| string | -1.2% | 9/16 | -0.4% |
| flat-10 | -2.3% | 7/16 | -2.4% |
| nested-array | +1.8% | 7/16 | +0.4% |

[Paired samples](experiments/valchecker-round-20-empty-children.json).
The [six-adapter suite](experiments/valchecker-round-20-validator-suite.json)
verified all 132 cells; in this unpaired run Stepweave construction
measured 6.0, 48.2 and 46.9 microseconds for trim/min, flat and nested,
against 1.5, 7.7 and 5.4 for Valchecker. The measured artifact SHA-256
is `c00b9bcd04ad51c5138f2a7834a8c20d58ef09eab75e1e139b9d052131842da1`.
Bundles changed by -1 to +65 B gzip. Full local pnpm check passed.

### Round 21: constructor for fluent Pipelines

Status: rejected. Each fluent `use` builds its Pipeline object with
`Object.assign(Object.create(proto), ...)`. The candidate used a private
constructor whose prototype is the registry prototype, so the object is
created in one step with the same own keys in the same order. A new test
checked setter order, that `use` is not constructible and the prototype
identity; it caught two mutants.

In 24 construction-only rounds against main with an identical control,
the candidate measured +5.5%, -0.5% and -4.2% for trim/min, flat and
nested, faster in 13 to 14 rounds, while the control was faster in 9 to
12. That is not separable from noise. The
[samples](experiments/valchecker-round-21-fluent-constructor.json) and
[candidate patch](experiments/valchecker-round-21-candidate.patch.txt)
are kept.

### Round 22: factory frame keeps its first Step directly

Status: rejected. This retried Round 7 after Rounds 18 to 20 removed
most other construction costs. A factory frame held its first configured
Step in a field and allocated the WeakSet only for a second Step. The
existing factory-frame tests failed on mutants of the candidate. Against
main, construction changed by +16.2%, +5.9% and -19.0%, faster in 9, 5
and 8 of 16 rounds: no signal. See the
[samples](experiments/valchecker-round-22-frame-first-step.json) and
[candidate patch](experiments/valchecker-round-22-candidate.patch.txt).

### Round 23: direct execution of a first bound leaf

Status: retained; full local check and six-adapter verification passed.
A warm flat-10 profile showed each field Pipeline building
`success(input)` only to pass it to its first Step, which then unwrapped
it. Bound own and projected leaves (`string`, `number`, `trim`,
`minLength`) now return a `direct(value)` beside `run`, and `step`
records it in the runtime record, as nested synchronous Pipelines
already did in Round 10. `direct(value)` performs exactly what
`run(success(value))` performs: the same reference check, the same
kernel call, the same Result verification and code check. `run` calls
`direct` for a successful Result and keeps the reference check before
returning a failure unchanged. A synchronous Pipeline whose first Step
has `direct` calls it with the input. Asynchronous Pipelines, generic
leaves and any other first Step are unchanged. Child handle maps
already prefer `direct`, so Object and Array fields whose child is a
bound leaf use it too.

A new test builds counted own and projected bound leaves and checks, for
one-, two- and three-Step Pipelines with success and failure inputs,
that each kernel runs exactly once, that the Pipeline returns what the
Steps' `run` chain returns, and that Results are verified and fresh. It
fails when the first Step runs twice, when `direct` skips the kernel,
and when `run` calls the kernel twice.

The first candidate sliced the frozen run list at configuration time,
which slowed construct-trim-min by about 52% (1 of 16 rounds faster).
Slicing a frozen array takes a slow path; the final candidate indexes
the frozen list. Measured against main with an identical main copy:

| Scenario | Change | Faster rounds | Main copy |
|---|---:|---:|---:|
| trim-min | -41.2% | 14/16 | +1.4% (7/16) |
| trim-min-failure (first candidate) | -42.1% | 15/16 | -1.2% (9/16) |
| flat-10 | -34.8% | 15/16 | -23.8% (13/16) |
| nested-array | -17.5% | 12/16 | -11.3% (10/16) |
| string | +0.6% | 8/16 | +3.7% (7/16) |
| construct-trim-min (24 rounds) | +17.3% | 10/24 | +11.3% (12/24) |
| construct-flat-10 (24 rounds) | -16.7% | 12/24 | +0.6% (11/24) |
| construct-nested-array (24 rounds) | +6.8% | 9/24 | -5.6% (17/24) |

Only trim/min separates clearly from the control. Flat and nested lean
faster in both runs but the control moved too. Construction is not
separable; each bound leaf now allocates one more closure and record.
[Paired samples](experiments/valchecker-round-23-leaf-direct.json).
The [six-adapter suite](experiments/valchecker-round-23-validator-suite.json)
verified all 132 cells; in this unpaired, noisier run Stepweave measured
86 ns for trim/min against 52 for Valchecker and 56 for Valibot, and
construction measured 6.9, 49.7 and 64.5 microseconds against 1.4, 8.3
and 6.4 for Valchecker. The measured artifact SHA-256 is
`c3ee99e2621859b1e4c12e58775fa214746dc9de059ec4bda8cd9945d579eced`.
Bundles changed by -1 to +206 B gzip. Full local pnpm check passed.

### Round 24: a direct child as its own shared handle

Status: rejected. Built-in Object and Array share one context-free handle
map, and each handle for a child with `direct` only called
`direct(value, undefined)`. The candidate put `direct` itself in that
shared map. Per-call maps bound to a context kept their wrappers, and the
existing structural and recursive tests failed when the shortcut was
applied to them too. Against main, flat-10 was faster in 13 of 16
rounds, exactly as often as the identical control, and no scenario
separated. See the
[samples](experiments/valchecker-round-24-shared-direct-handles.json) and
[candidate patch](experiments/valchecker-round-24-candidate.patch.txt).

### Round 25: setup-bound failure helpers for Object and Array, again

Status: retained; full local check and six-adapter verification passed.
This retried the first Round 14 variant after Rounds 18 to 23 changed
construction. For factories that opt in to `reuseInternalChildHandles`
(built-in Object and Array), `fail` and `failWith` are bound once per
executor, and the per-call `observed` WeakSet is replaced by the check
bound leaves use: a failure must already read as a failure before the
Result is verified. Custom multi-child kernels keep per-call provenance,
and their path no longer carries the unreachable shared-map branch.

A new test configures a trusted structural Step whose kernel returns an
object whose `ok` reads true first and false afterwards; it must throw
`unrecognized failure result`. It fails when that check is removed.
Applying the bound helpers to custom kernels fails an existing test.

Measured against main with an identical main copy:

| Scenario | Change | Faster rounds | Main copy |
|---|---:|---:|---:|
| nested-array-failure (24 rounds) | -15.0% | 20/24 | +9.6% (10/24) |
| flat-10-failure (24 rounds) | -5.8% | 15/24 | -8.6% (12/24) |
| construct-flat-10 (24 rounds) | +4.4% | 11/24 | +1.8% (13/24) |
| construct-nested-array (24 rounds) | -3.5% | 12/24 | +14.8% (8/24) |
| nested-array-failure (16 rounds) | -28.4% | 14/16 | -7.8% (12/16) |

Nested failure separates from the control; flat failure leans faster;
construction is within the control this time, unlike in Round 14.
[Paired samples](experiments/valchecker-round-25-bound-structural-helpers.json).
The [six-adapter suite](experiments/valchecker-round-25-validator-suite.json)
verified all 132 cells; in this unpaired run Stepweave measured 2171 ns
for nested failure against 928 for Valchecker and 1375 for Valibot. The
measured artifact SHA-256 is
`6a678e4df8d3285a3d7c43725a507a5db5f959ae0e6023361c9135660ef187aa`.
Bundles changed by -3 to +72 B gzip. Full local pnpm check passed.

### Round 26: an output factory per configured Object shape

Status: rejected. Object, looseObject and strictObject built a factory at
configuration that copies a private template, so the per-call WeakMap
lookup for that template went away. Results were identical across the
981 cases, and returning the template itself instead of a copy fails an
existing Object test and three recursive tests. A warm flat-10 profile
had put the template lookup at about 2% of the time, and the paired run
stayed within the identical control: flat-10 +0.5% (7/16), nested-array
-4.4% (12/16) while the control moved +8.3%, and nested-array-failure
+4.4% (7/16). See the
[samples](experiments/valchecker-round-26-output-factory.json) and
[candidate patch](experiments/valchecker-round-26-candidate.patch.txt).

### Round 27: index loops for issue groups built inside Object and Array

Status: retained; full local check and six-adapter verification passed.
Object (with looseObject and strictObject through the shared field
helper) and Array collect one issue group per failed field or item.
Each group is a fresh, dense array returned by `prependPath`, and the
list of groups is built by the helper itself. A failed flat-10 profile
spent 22.6% of its time in `flattenIssues`, which destructures with
the array iterator, copies with `slice` and flattens with `flat`. The
candidate adds an internal `joinIssueGroups` with two index loops and
uses it only for those internally built lists. The public
`flattenIssues` and every other caller are unchanged, and
`joinIssueGroups` is not exported from the public barrel. For dense
arrays the two return the same issues in the same order; the only
difference is that a patched `Array.prototype` iterator, `slice` or
`flat` no longer reaches these internal lists.

Results were identical across the 981 cases. Skipping the first issue
of each group fails 29 existing tests, and keeping only the first group
fails 7, including the test for multiple ordered issues in one projected
child group.

Measured against main with an identical main copy (16 rounds):

| Scenario | Change | Faster rounds | Main copy |
|---|---:|---:|---:|
| flat-10-failure | -32.9% | 16/16 | -3.2% (7/16) |
| nested-array-failure | -20.4% | 16/16 | +1.3% (7/16) |
| flat-10 | -3.9% | 12/16 | -3.1% (8/16) |
| nested-array | -4.7% | 10/16 | -7.2% (11/16) |

Both failure scenarios separate from the control; success scenarios do
not touch the changed code and stay within it.
[Paired samples](experiments/valchecker-round-27-join-issue-groups.json).
The [six-adapter suite](experiments/valchecker-round-27-validator-suite.json)
verified all 132 cells; in this unpaired run Stepweave measured 734 ns
for flat failure (Valchecker 422, Valibot 880) and 1616 ns for nested
failure (Valchecker 955, Valibot 1238). The measured artifact SHA-256 is
`dc51085bf9e4ffdde629e8c076d8cad8ef0a40cb29d80fe5980b4c6abc9b0d31`.
The validation bundle grew by 103 B gzip. Full local pnpm check passed.

### Round 28: the same join for the other built-in structures

Status: retained; full local check and six-adapter verification passed.
Round 27 left `flattenIssues` in union, record, tuple, map, set,
intersection, strictObject and the shared `pair` helper. In each of
them every group is a fresh array that the Step itself made with
`prependPath`, `prependBranch`, `projectSpread`,
`annotateIntersection`, `keyIssue` or a declared own issue, so they
now use `joinIssueGroups` too. Union checks for an empty error list by
length instead of destructuring it. The public `flattenIssues` is no
longer called inside the package.

Results were identical across the 981 cases and for the new failure
inputs below. Joining only the first union branch fails 8 existing
tests; dropping the value group in `pair` fails 3, including the map
test that checks both roles.

The standard scenarios do not reach these Steps, so the
[harness](experiments/valchecker-round-28-paired-cell.mjs.txt) adds four
collect-all or first-success failures. Measured against main with an
identical main copy (16 rounds):

| Scenario | Change | Faster rounds | Main copy |
|---|---:|---:|---:|
| union-failure | -29.6% | 16/16 | -1.8% (10/16) |
| tuple-failure | -26.6% | 16/16 | +1.6% (7/16) |
| strict-failure | -20.9% | 15/16 | -1.6% (11/16) |
| record-failure | -17.0% | 16/16 | -0.2% (6/16) |
| flat-10 | +0.5% | 9/16 | +0.9% (6/16) |

[Paired samples](experiments/valchecker-round-28-structure-issue-groups.json).
The [six-adapter suite](experiments/valchecker-round-28-validator-suite.json)
verified all 132 cells; its scenarios do not reach the changed code, and
its unpaired numbers moved within run-to-run variation (flat-10-failure
883 ns here against 734 ns in Round 27, with the same code on that path).
The measured artifact SHA-256 is
`afbb23c8e31d353760bd73526e260e96f6bc7b266edb2256220641ba13b68c2d`.
The validation bundle shrank by 12 B gzip. Full local pnpm check passed.

### Round 29: child roles replaced in place

Status: retained; full local check and six-adapter verification passed.
A Step with children copied `children` with a spread, then built a second
object with `Object.fromEntries` over `Reflect.ownKeys`, turning each
Pipeline into a Step on the way, and read the keys of that second object
again for the role list. The spread copy is private and each role is its
own data property, so the Step now reads the role list once, replaces
Pipelines in that copy and freezes it. Keys, order, symbol roles and a
`__proto__` role stay the same, and `asStep` still runs in role order.

Results were identical across the 981 cases. A new test passes Pipeline
children, including `__proto__` and symbol roles, and checks the role
order, the wrapping `use` Definitions and the run order. It passes on
main. Skipping the in-place replacement fails it; reading roles with
`Object.keys` fails it and the existing ordered-roles test. Building a
fresh object by assignment passes, because the children map is internal:
a `__proto__` role then lands on its prototype, where lookups still find
it, so that mutant is not observable.

Measured against main with an identical main copy (same harness as
Round 28):

| Scenario | Change | Faster rounds | Main copy |
|---|---:|---:|---:|
| construct-flat-10 (12 rounds) | -5.6% | 11/12 | +0.7% (7/12) |
| construct-flat-10 (16 rounds) | -3.9% | 11/16 | -0.2% (9/16) |
| construct-nested-array (12) | -3.6% | 8/12 | -2.3% (4/12) |
| construct-nested-array (16) | -0.3% | 7/16 | +0.8% (7/16) |
| construct-trim-min (12) | +1.1% | 6/12 | -0.5% (3/12) |
| flat-10 (12) | +1.7% | 5/12 | +0.7% (5/12) |
| flat-10-failure (16) | -0.4% | 7/16 | 0.0% (8/16) |

The gain is small and shows only where one Step has many children, as in
the flat ten-field object. [Paired samples](experiments/valchecker-round-29-child-roles-in-place.json).
The [six-adapter suite](experiments/valchecker-round-29-validator-suite.json)
verified all 132 cells. Its unpaired construction numbers are higher than
in Round 28 (construct-flat-10 38.9 µs against 32.1 µs), which the paired
runs above do not show, so they are read as host variation. The measured
artifact SHA-256 is
`08a3dac7a8ca08ae7f9e5274dd920fb0e8d3e7c570dad0570b8b083896b91c00`.
The core chunk grew by 9 B gzip and two entry chunks shrank by 1 B each.
Full local pnpm check passed.

### Round 30: one pass when a Pipeline is configured

Status: retained; full local check and six-adapter verification passed.
`configurePipeline` froze a snapshot of the Steps, looped over it for
ownership and mode checks, mapped it to Definitions and then mapped the
Definitions to runtimes. The snapshot is private and never exposed, so it
is now an unfrozen copy, and one loop checks each Step and collects its
Definition and runtime. The order of checks and errors is the same, the
public `steps` list is still a fresh frozen array, and
`initializeReferences` still runs before the executor is made.

Results were identical across the 981 cases and the existing 366 tests
pass. Mutants that skip the ownership check (6 failures), reverse the
Definitions (16) or the runtimes (47), or leave `steps` unfrozen (1) are
all caught.

Main ran 5% to 6% slower than its identical copy on construct-trim-min in
both 16-round runs, so the change is also compared with the copy round by
round:

| Scenario | Change vs main | vs main copy | Faster than copy |
|---|---:|---:|---:|
| construct-trim-min (run A) | -12.2% | -6.6% | 15/16 |
| construct-trim-min (run B) | -12.4% | -8.8% | 15/16 |
| construct-nested-array | -4.3% | -4.3% | 14/16 |
| construct-flat-10 | -1.1% | -0.9% | 9/16 |
| trim-min (A, B) | +2.5%, +0.2% | +2.3%, +1.6% | 6/16, 5/16 |
| flat-10 | +2.2% | +2.8% | 6/16 |
| nested-array | -2.0% | -3.4% | 9/16 |

The runtime path is unchanged and its numbers stay within the control
(the copy itself moved by up to 4.4%).
[Paired samples](experiments/valchecker-round-30-pipeline-single-pass.json).
The [six-adapter suite](experiments/valchecker-round-30-validator-suite.json)
verified all 132 cells. The measured artifact SHA-256 is
`f99426dfeb624b94120f6932d6c63209c2d6f6bce7caefd59c44f2cadca5b339`.
The core chunk grew by 17 B gzip. Full local pnpm check passed.

### Round 31: plain assignments for the fluent Pipeline

Status: retained; full local check and six-adapter verification passed.
Each fluent step built the new object with `Object.assign` from the
temporary record that `configurePipeline` returns plus a one-method
literal for `use`. The builder now assigns `mode`, `definition`,
`execute`, `asStep` and `use` one by one, in the same order.
`Object.assign` uses [[Set]], and so do plain assignments, so a setter
that a caller places on the inspectable fluent prototype still sees every
write in the same order. `use` is still a method named `use` without a
`prototype`.

Results were identical across the 981 cases. A new test puts setters on
all five keys and checks the write order, the own key order, the `use`
name and that it has no `prototype`; it passes on main. Swapping two
assignments fails it, defining `mode` instead of assigning it fails it and
the existing observable-assignment test, and an anonymous arrow for `use`
fails it.

Measured against main and an identical main copy (16 rounds each):

| Scenario | vs main | vs main copy | Faster than copy |
|---|---:|---:|---:|
| construct-trim-min (run A) | -9.5% | -6.9% | 14/16 |
| construct-trim-min (run B) | -8.8% | -7.8% | 15/16 |
| construct-flat-10 (A) | +1.2% | -5.2% | 12/16 |
| construct-flat-10 (B) | -7.5% | -5.7% | 13/16 |
| construct-nested-array | -8.7% | -4.5% | 13/16 |
| trim-min | +0.1% | +1.1% | 5/16 |
| flat-10 | +0.3% | -0.7% | 10/16 |
| string | +1.7% | -0.3% | 8/16 |

In run A the main copy ran 4.8% slower than main on construct-flat-10, so
that row only reads clearly against the copy.
[Paired samples](experiments/valchecker-round-31-builder-assignments.json).
The [six-adapter suite](experiments/valchecker-round-31-validator-suite.json)
verified all 132 cells. The measured artifact SHA-256 is
`b60e72f26cc888cc20cbb7a4fd88dd0ee1c41eaf92687a912fe942545f779306`.
The core chunk grew by 54 B gzip. Full local pnpm check passed.

### Round 32: recursive references read children in place

Status: retained; full local check and six-adapter verification passed.
Every configured Step and Pipeline initializes its recursive references
once. That check mapped a Step's children to a new array of their
definitions before it looked each one up. It now reads Pipeline steps or
Step children in place, and a small helper keeps the same lookup and the
same throw for each child.

Results were identical across the 981 cases and all 367 tests pass.
Skipping Step children fails 3 tests. Removing the throw for two
different unresolved bindings fails no test, and the same mutant also
survives on main: the lexical check rejects a second free reference first
(`Recursive reference outside lexical binding`), so that branch is a
defensive check the public API cannot reach.

Wall-clock pairs could not resolve the effect on this host: main and its
identical copy differed by up to 9% within a pass. This round therefore
used instruction counts from cachegrind as the primary measure. Each
count is the difference between 3000 and 1000 constructions after
warm-up, divided by 2000, with Node in single-threaded mode.

| Scenario | Main | Main copy | Change | vs main |
|---|---:|---:|---:|---:|
| construct-flat-10 | 365,048 | 362,928 | 320,020 | -12.3% |
| construct-nested-array | 370,614 | 374,861 | 361,813 | -2.4% |
| construct-trim-min | 83,634 | 85,405 | 82,561 | -1.3% |

Instruction counts are not time, so the table says the change
does less work per construction, not how much faster it runs. The flat
fixture configures ten single-step Pipelines as children, so it touches
this check most often.
[Records and paired timing passes](experiments/valchecker-round-32-reference-children-in-place.json),
[instruction-count harness](experiments/valchecker-round-32-instruction-count.mjs.txt).
The [six-adapter suite](experiments/valchecker-round-32-validator-suite.json)
verified all 132 cells. The measured artifact SHA-256 is
`dfc5d047f90dc219bdd71777cdd70b6d6a794095357c23a28198a3727b804344`.

### Round 33: strictObject reuses child handles

Status: retained; full local check and six-adapter verification passed.
The shared typescript-runtime-type-benchmarks case showed strictObject
about three times slower than object on the same data, while the other
libraries slowed only slightly. The cause was that `object` is registered
with `reuseInternalChildHandles` and `strictObject` was not, so every
context-free strict call rebuilt a frozen map of child handles. The strict
kernel meets the same conditions as object's: it keeps the handles
internal and returns a Result minted by its own helpers. It is now
registered the same way. Recursive calls still get handles bound to their
context.

All 367 tests pass and the 981 recorded cases are identical; they do not
exercise strictObject, so a new differential check compares main and the
change on 240 strict cases (both policies, nested strict, strict inside
object and array, recursion, symbol, null-prototype and `__proto__`
keys). All 240 are identical.

Instruction counts per execution on the shared object (cachegrind, the
difference between 30000 and 10000 calls divided by 20000):

| Case | Main | Main copy | Change | vs main |
|---|---:|---:|---:|---:|
| strict, valid | 34,605 | 33,737 | 20,193 | -41.6% |
| strict, extra key | 36,638 | 36,911 | 22,873 | -37.6% |
| loose object (control) | 12,062 | 12,037 | 11,915 | -1.2% |

Paired timing (12 rounds): strict-failure 28.1% faster than main and 26.8%
faster than the main copy (12/12); flat-10 stayed within the control.
[Records](experiments/valchecker-round-33-strict-handles.json),
[instruction-count harness](experiments/valchecker-round-33-instruction-count.mjs.txt),
[differential check](experiments/valchecker-round-33-strict-differential.mjs.txt).
The [six-adapter suite](experiments/valchecker-round-33-validator-suite.json)
verified all 180 cells. The measured artifact SHA-256 is
`b77f66bcb459ee0a795457120ea8f7394c2e347a5112091d12b634c3043a712a`.

### Round 34: scan strict extras without a filtered copy

Status: rejected; the code was reverted. The strict kernel collects
undeclared keys with `Reflect.ownKeys(value).filter(...)`. A loop that
pushes only undeclared keys avoids the filtered copy. It kept the 240
strict differential cases, the 981 recorded cases and all tests
identical, but instruction counts per call did not move (strict 20,072
to 20,089, strict with an extra key 22,713 to 22,632, loose object
control 11,925 to 11,978). The copy is not where the time goes.

### Round 35: own-key enumeration for strictObject

Status: rejected; a test now records the semantic reason. Profiling the
strict call puts about 28% of execution on `Reflect.ownKeys(value)`. On
a 7-key object it takes about 241 ns, while `Object.getOwnPropertyNames`
followed by `Object.getOwnPropertySymbols` takes about 47 ns and returns
the same keys in the same order for ordinary objects. The change cut
instructions per strict call by 19.2% (20,216 to 16,336).

It is not equivalent for a Proxy: the two calls run the `ownKeys` trap
twice, and an unstable trap could yield a key list that no single
snapshot produced. Valchecker's strictObject uses `Object.keys` plus
enumerable own symbols, which also skips non-enumerable keys; stepweave
rejects every undeclared own key. No portable check tells a Proxy apart
without running a trap, so the faster form cannot be limited to ordinary
objects. A new unit test asserts that strictObject runs the `ownKeys`
trap once and still reports non-enumerable and symbol keys; the change
fails it. [Records](experiments/valchecker-round-34-35-strict-keys.json).
Round 48 later adopted the change by the owner's decision.

### Round 36: boolean binds its leaf helpers

Status: retained; full local check and six-adapter verification passed.
A profile of the shared typescript-runtime-type-benchmarks object put
about 11% of loose execution in the generic leaf wrapper. Of the object's
leaves, `number` and `string` were already registered with
`bindInternalLeafHelpers`, but `boolean` was not, so each boolean field
built a fresh helper context, `fail` and `failWith` closures and a lazy
WeakSet on every call. The boolean kernel is closed and returns one fresh
Result from `success` or `fail`, the condition for binding, so it is now
registered the same way and uses the bound projected executor.

A new test checks that an incoming failure passes through unchanged, that
both policies report the exact `notBoolean` failures inside an object,
and that boolean has a direct runtime; the direct-runtime assertion fails
on main. All 369 tests pass, the 981 recorded cases and 240 strict
differential cases are identical.

Instruction counts per execution (cachegrind; loose from 10000 and 30000
calls, strict from 30000 and 90000 calls, construction from 1000 and
3000):

| Case | Main | Main copy | Change | vs main |
|---|---:|---:|---:|---:|
| loose object | 11,741 | 11,808 | 11,288 | -3.9% |
| strict object | 20,418 | 20,722 | 18,395 | -9.9% |
| flat construction | 322,377 | | 321,008 | -0.4% |

Paired timing (12 rounds, main copy as control):

| Scenario | Change | Faster rounds | Control change |
|---|---:|---:|---:|
| rtb loose object | -19.8% | 11/12 | -4.2% |
| rtb strict object | -7.1% | 11/12 | +6.5% |
| flat-10 (no boolean) | +3.2% | 5/12 | -1.4% |
| construct-flat-10 | -1.1% | 5/12 | -3.6% |

[Records](experiments/valchecker-round-36-boolean-bound.json). The
[six-adapter suite](experiments/valchecker-round-36-validator-suite.json)
verified all 180 cells. The measured artifact SHA-256 is
`6618b4150cf5855f35a0b99167a8fea6a0114e831cd0e423642615221f2ca83d`.

### Round 37: other closed primitives bind their leaf helpers

Status: retained; full local check and six-adapter verification passed.
Round 36 bound `boolean`. `bigint`, `symbol`, `unknown` and `never` have
the same closed kernels, each returning one fresh Result from `success`
or `fail` with no parameters, so they now register with
`bindInternalLeafHelpers` too. `defined`, `nonNull`, `nonNullish` and
`literal` are dependent factories and are left for a separate round.

A new test checks that the five closed primitives have a direct runtime
(it fails on main), that an incoming failure passes through unchanged,
that `unknown` keeps the value's identity, and the exact failures in both
policies inside an object. All 370 tests pass, and the 981 recorded cases
and 240 strict differential cases are identical. None of these leaves
appear in the six-adapter suite, so it only confirms that nothing else
moved.

On an object with a bigint, a symbol and two unknown fields (collect-all),
instructions per execution fell from 8,336 (main copy 8,419) to 4,547,
about 45%. In 12 paired rounds that object ran 50.7% faster (12/12, the
main copy moved +3.0%); the rtb loose object (+3.0%, control +5.2%) and
construct-flat-10 (-1.9%, control +1.7%) stayed within the control.
[Records](experiments/valchecker-round-37-closed-primitives.json). The
[six-adapter suite](experiments/valchecker-round-37-validator-suite.json)
verified all 180 cells. The measured artifact SHA-256 is
`8f562b29240ae688bdb01c131fca4d2879cdbb3101066856e36a1a18340913a4`.

### Round 38: numeric and length refinements bind their leaf helpers

Status: retained; full local check and six-adapter verification passed.
After Rounds 36 and 37 about 80 built-in factories still used the generic
leaf wrapper. This round takes the common numeric and length refinements:
`maxLength`, `length`, `atLeast`, `atMost`, `greaterThan`, `lessThan`,
`integer`, `finite`, `safeInteger`, `multipleOf` and `isNaN`. Each kernel
is closed and returns one fresh Result from `success` or `fail`, as
`minLength` already did. Most are dependent factories; the bound executor
is kept through `forInput`, as it is for `minLength`.

The bound-leaf test now checks that all eleven have a direct runtime (it
fails on main), pass an incoming failure through, and produce their exact
failures in pipelines and inside an object. All 371 tests pass, and the
981 recorded cases and 240 strict differential cases are identical.

On an object with `number().integer().atLeast(0).atMost(150)`,
`string().maxLength(50)` and `number().finite().multipleOf(0.5)`
(collect-all), instructions per execution fell from 13,357 (main copy
13,367) to 7,975, about 40%. In 12 paired rounds it ran 32.2% faster
(12/12, the main copy moved -0.3%); trim-min (+0.8%), the rtb loose object
(+1.0%) and construct-flat-10 (+4.0%, control -4.3%, 6/12) stayed within
the control. [Records](experiments/valchecker-round-38-refinements.json).
The [six-adapter suite](experiments/valchecker-round-38-validator-suite.json)
verified all 180 cells. The measured artifact SHA-256 is
`f05a4a9de79de863581ad56a4bae59d1ae57ed9b8948b82d5074fe8c6847be79`.

### Round 39: dependent primitives and text affixes bind their leaf helpers

Status: retained; full local check and six-adapter verification passed.
`defined`, `nonNull`, `nonNullish`, `literal`, `startsWith` and
`endsWith` have closed kernels that return one fresh Result from
`success` or `fail`, so they now register with
`bindInternalLeafHelpers`. `matches` is built through a wrapper factory
and is left for a separate look.

The bound-leaf test now also checks these six: a direct runtime (fails
on main), incoming-failure passthrough, identity of accepted values, and
exact failures inside an object and alone, including `-0` against
`literal(0)` and the `startsWith` position and `endsWith` end position.
All 372 tests pass, and the 981 recorded cases and 240 strict
differential cases are identical.

On an object with `unknown().literal('user')`, `string().startsWith(...)`,
`string().endsWith(...)`, `unknown().nonNullish()` and
`unknown().defined()` (collect-all), instructions per execution fell from
12,155 (main copy 12,312) to 7,626, about 37%. In 12 paired rounds it ran
38.2% faster (12/12, the main copy moved +2.6%); the refined object
(-1.4%), the rtb loose object (-1.8%) and construct-flat-10 (+1.2%)
stayed within the control.
[Records](experiments/valchecker-round-39-affixes.json). The
[six-adapter suite](experiments/valchecker-round-39-validator-suite.json)
verified all 180 cells. The measured artifact SHA-256 is
`9d115c17e195f0f6b76fd61f79f1955ceb6a00a9d4436e673f9fd639ad51fa7d`.

### Round 40: format checks bind their leaf helpers

Status: retained; full local check and six-adapter verification passed.
Sixteen format checks (`base64`, `base64Url`, `cuid2`, `email`, `emoji`,
`hex`, `hostname`, `ip`, `isoDate`, `isoDateTime`, `isoTime`,
`jwtFormat`, `mac`, `nanoid`, `ulid` and `uuid`) have closed kernels
that return one fresh Result from `success` or `fail`, so they now
register with `bindInternalLeafHelpers`. `mimeType` and `url` are built
through wrapper factories, like `matches`, and are left for a separate
look.

A new format test checks all sixteen: a direct runtime (fails on main),
incoming-failure passthrough, one standard valid and one invalid input
per check with its exact failure code and payload (including the `emoji`
mode and the `ip` version), and exact failures inside a collect-all
object. The valid and invalid inputs come from the formats' own
definitions, and the behaviour assertions also pass on main. All 373
tests pass, and the 981 recorded cases and 240 strict differential cases
are identical.

On an object of `hex`, `uuid`, `ulid`, `nanoid` and `isoDate` string
fields (collect-all), 12 paired rounds ran 24.0% faster (12/12, the
main copy moved +0.4%). The affix object (-0.9%) and the rtb loose
object (+0.1%) stayed within the control. Construction of the format
object and of flat-10 moved within a control that itself moved up to
7.7% across two paired runs. Cachegrind counts for these harnesses were
dominated by work unrelated to the change, so they are not used.
[Records](experiments/valchecker-round-40-formats.json). The
[six-adapter suite](experiments/valchecker-round-40-validator-suite.json)
verified all 180 cells. The measured artifact SHA-256 is
`092b2b65aab29e547d33fdd917471bb9f7373ac75270586e6f43c64445ceb290`.

### Round 41: size, measurement, membership, instance and date checks bind their leaf helpers

Status: retained; full local check and six-adapter verification passed.
`maxSize`, `minSize`, `size`, `empty`, `notEmpty`, `has`, `hasValue`,
`includes`, `blob`, `file`, `instance` and `date` have closed kernels
that return one fresh Result from `success` or `fail`, so they now
register with `bindInternalLeafHelpers`. The conversion and JSON steps
and `oneOf` pass the same check and are left for the next round, so each
round stays one family. `before`, `after` and `lookup` are built through
wrapper factories and are left out.

A new collection test checks all twelve: a direct runtime (fails on
main), incoming-failure passthrough, identity of accepted values, and
exact failures inside a collect-all object and alone, including a `NaN`
member for `hasValue`, an explicit and an omitted `includes` position,
an invalid `Date`, and a `Blob` that is not a `File`. The behaviour
assertions also pass on main. All 374 tests pass, and the 981 recorded
cases and 240 strict differential cases are identical.

On an object of a `Set` checked with `instance`, `minSize`, `maxSize`
and `has`, an array checked with `includes` and `notEmpty`, and a
`date()` field (collect-all), 12 paired rounds ran 42.9% faster (12/12,
the main copy moved +2.2%). The first run showed the untouched format
object at +7.6%; a repeat put it at -1.7%, with the affix object at
+0.3%, so it was noise. Construction stayed within the control.
[Records](experiments/valchecker-round-41-collections.json). The
[six-adapter suite](experiments/valchecker-round-41-validator-suite.json)
verified all 180 cells. The measured artifact SHA-256 is
`f88eba4a76e660bc207482cc336576e73daff5f08eaf3d8aeedd58b7cb38852d`.

### Round 42: conversion, JSON and oneOf steps bind their leaf helpers

Status: retained; full local check and six-adapter verification passed.
`parseBigint`, `parseBoolean`, `parseNumber`, `toBigint`, `toNumber`,
`toSafeNumber`, `toString`, `json`, `parseJSON`, `stringifyJSON` and
`oneOf` have closed kernels that return one fresh Result from `success`
or `fail`, so they now register with `bindInternalLeafHelpers`. User
code these kernels reach (a `valueOf`, a `toJSON`) runs at the same
point as before, and its exceptions are caught by the kernels exactly as
before. `lookup` and `templateLiteral` are built through wrapper
factories and are left out.

A new conversion test checks all eleven: a direct runtime (fails on
main), incoming-failure passthrough, converted outputs inside a
collect-all object, and exact failures alone, including both safe-integer
bounds, `invalidBigintText` for `'1.5'`, `notOneOf` with its expected
values, and the thrown `SyntaxError`, `TypeError` and `RangeError` kept
in `conversionFailed`, `invalidJSON` and `serializationFailed` payloads.
The behaviour assertions also pass on main. All 375 tests pass, and the
981 recorded cases and 240 strict differential cases are identical.

On an object of `parseNumber`, `parseBoolean`,
`parseBigint().toSafeNumber()`, `oneOf` and `parseJSON` fields
(collect-all), 12 paired rounds ran 34.3% faster than main (12/12). The
main copy itself read 9.1% faster than main there, so the gain against
the copy is about 28%. The collection object (-0.5%), the rtb loose
object (+2.7%) and construction stayed within the control.
[Records](experiments/valchecker-round-42-conversions.json). The
[six-adapter suite](experiments/valchecker-round-42-validator-suite.json)
verified all 180 cells. The measured artifact SHA-256 is
`210c642920145cb4f303349b13b94590ab44be083c7f2005a3f5ffbeee633e91`.

### Round 43: bound leaves reuse one helper context

Status: rejected; the runtime remains the Round 42 version. Each bound
leaf executor allocates a `{ success, fail, value }` context per call.
The candidate kept one context per executor, set `value` before the
kernel and cleared it in a `finally`, and documented that a bound kernel
must read the context on entry and never keep it. All 65 bound kernels
destructure their parameter, and the 981 recorded cases and 240 strict
differential cases were identical.

In 12 paired rounds the candidate read +18.2% on trim/min, +1.1% on the
flat object and -10.2% on the flat failure, with the main copy moving up
to +27% on the strict rtb object. A second interleaved run of main, a
main copy, the candidate and a variant without the `finally` read
trim/min +9.5% and +14.1%, flat +34.5% and +15.1% (main copy +9.5%),
and a single string +3.4% and +7.3%. Both variants are slower on success
paths. The likely cause is that V8 already removes the fresh context once
the kernel is inlined, while a shared mutable object cannot be removed.
The [samples](experiments/valchecker-round-43-context-reuse.json) and
[candidate patch](experiments/valchecker-round-43-candidate.patch.txt)
are kept.

### Round 44: object fields call their handles from a list

Status: retained. `validateDeclaredFields` looked up each field's child
handle by key on the frozen handle record, a keyed load that sees a
different key every iteration. `object`, `strictObject` and
`looseObject` now pass a list of handles in key order. Each configured
object keeps the list for the last handle record it saw and rebuilds it
when a different record arrives; context-free calls reuse one record, so
they reuse one list. A nested call of the same object with a
context-bound record replaces the kept list, but the outer call already
holds its own. The private lowering builds its list once.

A new test checks the list order (with a symbol key), that one record
keeps one list and a new record gets a new one, and runs a recursive
tree through all three object steps, where the same object runs nested
before the outer call reaches its last field, for exact outputs and
failures. Keeping the first list forever, or reversing it, fails both
tests; the tree test also passes on main. All 377 tests pass, and the 981
recorded cases and 240 strict differential cases are identical.

In 12 paired rounds against main, the flat object of ten strings ran
14.4% faster (11/12), the rtb loose object 10.2% (12/12) and the rtb
strict object 8.1% (11/12), with the main copy within 0.5%. The flat
failure read -4.2%, the nested array -1.4%, and construction +1.4%
(main copy +1.0%). A looseObject of ten strings read +3.5% at the median
and -6.4% at the lower quartile: it does not reuse its handle record, so
its list is rebuilt per call. [Records](experiments/valchecker-round-44-field-handles.json). The
[six-adapter suite](experiments/valchecker-round-44-validator-suite.json)
verified all 180 cells. The measured artifact SHA-256 is
`e63e06a709414e8f1d95647e0b43ca6ff39942899631b97462c6bf98285a0161`.

### Round 45: looseObject reuses child handles

Status: retained. `object` (from the start) and `strictObject` (Round 33)
are registered with `reuseInternalChildHandles`; `looseObject` was not, so
every context-free call rebuilt a frozen record of child handles and,
after Round 44, its field handle list. Its kernel meets the same
conditions: it keeps the handles internal and returns a Result minted by
its own helpers. It is now registered the same way, and recursive calls
still get handles bound to their context.

No runtime behaviour changes, and handle reuse is not observable through
the public API, so no new test discriminates it; Round 44's tree test
already runs `looseObject` recursively with context-bound handles. All 377
tests pass. The 981 recorded cases and 240 strict cases are identical, and
a new [differential check](experiments/valchecker-round-45-loose-differential.mjs.txt)
runs the strict check's 240 cases through `looseObject` (both policies,
nesting, recursion, symbol, null-prototype and `__proto__` keys): all
identical.

In 12 paired rounds against main, a looseObject of ten strings ran 50.3%
faster (12/12), while the main copy read +2.1%. The flat object (-2.1%),
the rtb loose object (+1.2%) and construction (+0.2%) stayed within the
control. [Records](experiments/valchecker-round-45-loose-handles.json). The
[six-adapter suite](experiments/valchecker-round-45-validator-suite.json)
verified all 180 cells. The measured artifact SHA-256 is
`3728e0b0102fde2a81fed7d00ac6092b42f4a90a15a08bdc0767cd5129e3dfa2`.

### Round 46: own keys of internal copies

Status: retained; the gain is small but consistent. Round 35 found that
`Reflect.ownKeys` takes about 240 ns on a 7-key object, while
`Object.getOwnPropertyNames` followed by `Object.getOwnPropertySymbols`
returns the same keys in the same order for an ordinary object, and
rejected the pair for caller values because a Proxy would run its
`ownKeys` trap twice. Four construction sites list the keys of objects
the package creates itself: the spread copy of a Step's children in
`internal/core.ts` and the frozen shape snapshots in `object`,
`strictObject` and `looseObject`. These cannot be a Proxy, so they now use
a private `ownKeysOfCopy` helper built on the pair. Caller values,
including object shapes and validated inputs, keep `Reflect.ownKeys`.

A new test compares the helper with `Reflect.ownKeys` on objects with
integer, `__proto__`, symbol and non-enumerable keys, frozen and
null-prototype objects and a spread copy, and checks that `object` and
`strictObject` keep the declared role and output order for numeric,
`__proto__` and symbol keys. Putting symbols first or dropping them fails
both tests. All 379 tests pass, and the 981 recorded, 240 strict and 240
loose differential cases are identical.

In 12 paired rounds against main, construction of the flat object ran
2.4% faster (10/12; main copy +0.2%), the strict rtb object 5.0% (10/12;
main copy -1.8%) and the nested array 2.3% (11/12; main copy +0.7%).
Execution of the flat object stayed within the control. The gain matches
about two key listings saved per object construction.
[Records](experiments/valchecker-round-46-own-keys.json). The
[six-adapter suite](experiments/valchecker-round-46-validator-suite.json)
verified all 180 cells. The measured artifact SHA-256 is
`5c01c4ead1a8dd2e16f37bb76bc7d875c07dd6735d67b3b87a6463d4006e3bca`.

### Round 47: nested Pipeline Definition without a spread

Status: retained; the gain is small but consistent. Construction has no
single dominant cost: a profile of the flat ten-field object spreads
about a tenth each over Step configuration, runtime registration,
Pipeline configuration and the `asStep` wrapper. The wrapper built its
Definition with a conditional spread of `{}` or `{ evidence }`, which
clones an intermediate object on every call, and read the last Step's
evidence each time. It now reads that evidence once per Pipeline and
picks one of two fixed literals in a private `useDefinition` helper. The
evidence key stays first when present, and every call still builds its
own frozen Definition, failure, parameter and child arrays.

A new test checks the key order with and without evidence, the values,
that every part is frozen and that two `asStep` calls share no part.
Moving the evidence key after `boundary` or sharing the failure array
fails it; it passes on main. All 381 tests pass, and the 981 recorded,
240 strict and 240 loose differential cases are identical.

Over 22 paired rounds against main, construction of the flat object ran
2.5% to 3.1% faster (16/22; main copy 11/22) and the strict rtb object
2.4% to 4.4% faster (17/22; main copy 8/22). The nested array object,
timed in the first 10 rounds only, stayed within the control (-0.6%,
7/10; main copy 3/10). Execution is unchanged because the wrapper's run
function is the same, so the six-adapter suite is deferred to the next
material change. [Records](experiments/valchecker-round-47-use-definition.json).

### Round 48: strictObject lists own keys in two calls

Status: retained by the owner's decision on 2026-12-13. Round 35 rejected
this change because a Proxy input runs its `ownKeys` trap twice, and an
unstable trap could yield a key list no single snapshot produced. The
owner accepted that trade for the speed. strictObject's undeclared key
check now uses the shared `listOwnKeys` helper (the Round 46 helper,
renamed from `ownKeysOfCopy` because it now also reads a caller's value).
Ordinary objects give the same keys in the same order as before, so
non-enumerable and symbol keys are still rejected. Object shapes, record
and looseObject inputs keep `Reflect.ownKeys`.

The Round 35 test now expects two trap calls with the same result, and a
new test checks that undeclared keys are reported as integer keys, other
strings in creation order, then symbols. Restoring `Reflect.ownKeys` fails
the first; listing symbols before names fails both. All 382 tests pass, and
the 981 recorded, 240 strict and 240 loose differential cases are identical.

In 12 paired rounds against main, the strict rtb object ran 32.0% faster
(12/12; main copy -0.5%) and the strict failure 17.6% faster (12/12; main
copy +1.1%). Strict construction (0.0%), flat object (+0.6% in a second
run of 12, 5/12; control -0.3%) and rtb loose (-0.9%) stayed within the
control; their built code is unchanged.
[Records](experiments/valchecker-round-48-strict-own-keys.json). The
[six-adapter suite](experiments/valchecker-round-48-validator-suite.json)
verified all 180 cells, also covering Round 47. The measured artifact
SHA-256 is `4c5f366aa1715409d6821fe68ac906be453b37b4bf81e0146bba4c53788803c4`.

### Round 49: direct entry for trusted structures

Status: rejected; the runtime is unchanged. Bound leaves expose
`direct(value)`, which does what `run(success(value))` does without the
incoming Result, and Pipelines and parent child handles call it when it
exists. The candidate gave the same entry to trusted structures with
reusable child handles (`object`, `strictObject`, `looseObject` and the
other `reuseInternalChildHandles` factories), so a nested object and a
top-level object Pipeline would skip one Result allocation and one run
wrapper. Tests and the 981, 240 and 240 differential cases were unchanged.

The rtb loose object, whose nested object is a child Pipeline, ran 3.8%
and 5.4% faster in two runs (8/10 and 11/12). The flat object and the
nested array got slower: in a third run of 14 rounds with longer cells,
flat-10 was 9.4% slower (1/14 faster; main copy -1.7%) and nested-array
12.4% slower (3/14; main copy -0.8%). Calling the object kernel through
the direct entry from the Pipeline executor costs more than the Result it
saves at the top level. A version that keeps the top-level Pipeline on
`run` and uses `direct` only from parent handles would need a second
registration path; it is not tested here.
[Records](experiments/valchecker-round-49-direct-structures.json),
[candidate patch](experiments/valchecker-round-49-candidate.patch.txt).

### Round 50: fixed literal for dependent Definitions

Status: retained. Round 9 gave ordinary Steps a fixed-shape Definition
literal; Steps with evidence, a dependent flag or cases still built theirs
from three conditional spreads. Dependent Steps without evidence or cases
are common (`minLength` and the other argument-dependent refinements), so
they now get a second fixed literal with `dependent` in the same place.
Steps with evidence or cases keep the spread form.

The existing Definition shape test already pins the key order of
`minLength(2).definition`; moving `dependent` after `params` fails it.
All 382 tests pass, and the 981 recorded, 240 strict and 240 loose
differential cases are identical.

In 12 paired rounds against main, construction of the nested array
object ran 10.3% faster (12/12; main copy -1.2%) and of the refined object
4.1% faster (11/12; main copy -0.5%). Trim/min construction (-2.3%, 7/12)
and flat construction (+0.1%), which have no dependent Step or one only,
stayed near the control. Execution of trim-min, nested-array and refined
stayed within the control (+0.8% for trim-min in a longer rerun, 6/12).
[Records](experiments/valchecker-round-50-dependent-definition.json).

### Round 51: last evidence read by index

Status: rejected; the runtime is unchanged. A construction profile put
about 4% of self time on `definition.steps.at(-1)?.evidence` in
`configurePipeline`. The candidate read the last Definition from the
local list by index. In 20 paired rounds construction ran 1.6% to 3.7%
faster (13 to 16 of 20 faster), but the main copy also won 6 to 12 of 20
and moved by up to 1.7%, so the difference is within the measurement
noise. A first run against a stale control looked larger; it is not
recorded. [Records](experiments/valchecker-round-51-evidence-read.json).

### Round 52: one-step Pipeline children call their Step directly

Status: rejected; the runtime is unchanged. A flat object field such as
`v.string()` is a one-step Pipeline nested as a Step. Its parent handle
calls the Pipeline's synchronous executor, which only checks the
Pipeline's recursive binding and calls the Step's direct entry. The
candidate registered the Step's direct entry as the nested Pipeline's own
when the Pipeline is synchronous, has one Step with a direct entry and
has no unresolved recursive binding, which is fixed once references are
initialized. The public `execute` was unchanged, and the 981 recorded
differential cases were identical.

In 12 rounds flat-10 ran 6.9% faster (9/12; main copy +8.7%), but
nested-array ran 5.4% slower (5/12). A second run with longer cells gave
flat-10 -0.6% (9/12; main copy -4.1%) and nested-array +7.7% (4/12; main
copy +7.8%), so neither the gain nor the loss is clear of the noise. The
parent handle's call site now sees leaf entries and Pipeline executors
together, which may cost what the saved frame gains.
[Records](experiments/valchecker-round-52-single-step-direct.json),
[candidate patch](experiments/valchecker-round-52-candidate.patch.txt).

### Round 53: fixed call sites for three-step Pipelines

Status: retained. A synchronous Pipeline whose first Step has a direct
entry already had its own executor for one and two Steps; three or more
Steps went through one shared loop, `runs[index](r, context)`. That
loop's call site is shared by every longer Pipeline in a program, so it
sees many kinds of run. A nested-array profile put about 11% of self time
in it, from `string().trim().minLength(3)`. Three-step Pipelines now get
a third executor that calls the second and third runs from their own call
sites, like the two-step one. Longer Pipelines keep the loop.

The executor is covered by existing tests: calling the third run before
the second fails eight of them, including the Round 23 test that counts
each kernel and compares the Pipeline with its `run` chain. All unit
tests pass, and the 981 recorded differential cases are identical.

In two paired runs with longer cells (14 and 20 rounds), the lower
quartile of trim-min was 16.5% and 17.3% faster (10/14 and 17/20; main
copy -1.0% and -0.8%) and of nested-array 8.5% and 5.1% faster (9/14 and
13/20; main copy +2.7% and -1.7%). Minimums moved less, because the
candidate stays in the faster of the two states a cell can settle in
more often. Trim-min failure (+1.1%), flat-10 (+1.3%) and trim-min
construction (-2.0%; main copy -2.2%) stayed with the control.
The [six-adapter suite](experiments/valchecker-round-53-validator-suite.json)
verified all 180 cells; trim-min went from 71 to 56 ns and nested-array
from 790 to 681 ns against the run after Round 50. The measured artifact
SHA-256 is
`cc1cdf79c16694e5690e1d4d9672b2e53fdbb7a65dee7afa2dab5953cacbce69`.
[Records](experiments/valchecker-round-53-three-step.json).

### Round 54: skip reference lookups before any unresolved reference

Status: retained. Every configured Step and Pipeline initializes its
recursive references: it reads its `recursive` metadata and looks up each
child in the `freeReferences` WeakMap, and `requireOwnedStep` looks the
Step up again. Only graphs with an unresolved reference inside a
`recursive` binding ever enter that map, so in a program without one
every lookup misses. A nested-array construction profile put
`initializeReferences` alone at about 7% of self time.

`internal/references.ts` now keeps a flag that is set when the first
unresolved reference is recorded and never cleared. Until then
`initializeReferences` returns at once for a node without `recursive`
metadata, and `requireConfigurableReference` returns without a lookup.
Nodes with metadata, and every node configured after the first recorded
reference, take the existing path; collected entries leave the flag set,
which only costs the lookups again. Execution-time checks are unchanged.

Existing recursive tests cover the flag: never setting it, or skipping
nodes that do carry `recursive` metadata, fails four of them. The 981
recorded differential cases are identical.

In 14 paired rounds construction ran faster in the lower quartile: flat
8.5% (14/14; main copy -1.8%), nested array 6.5% (12/14; main copy
+1.4%) and trim/min 4.3% (12/14; main copy +0.3%). Execution of flat-10,
nested-array and trim-min stayed with the control.
[Records](experiments/valchecker-round-54-no-free-references.json).

### Round 55: boundary summary only when a Pipeline is nested

Status: retained. Every fluent call configures a whole new Pipeline, so
`v.string().trim().minLength(3)` configures three, and each summarized its
input boundary and read its last Step's evidence. Both only feed the
Definition of the Pipeline nested as a Step. `configurePipeline` now reads
them from the frozen Step Definitions inside `asStep`. Intermediate
Pipelines that are never nested skip the work; a Pipeline nested more than
once reads them again, which gives the same values because the
Definitions are frozen.

Existing tests cover both inputs: reading the first Step's evidence fails
four tests, and summarizing without the first Step fails seven. All 382
tests pass, and the 981 recorded differential cases are identical.

Trim/min construction ran 12.2% and 12.1% faster in the lower quartile in
two paired runs (14/14 and 11/12; main copy -1.5% and -0.4%). Nested
array construction ran 0.9% and 6.1% faster (9/14 and 11/12; main copy
-0.2% and -4.1%). Flat construction, whose fields are all nested, stayed
with the control (+3.0%; main copy +2.6%).
[Records](experiments/valchecker-round-55-lazy-boundary.json).

### Round 56: one pass over a Step's children

Status: retained. A Step with children walked its roles three times: once
to replace nested Pipelines with their Steps, once to check each child,
and once more to build the frozen `children` entries of its Definition.
It now does all three in one loop per role. Converting a Pipeline has no
observable effect, so checking each child before converting the next
throws the same error for the same first failing role; the evidence
getter is still read only after every child passed.

Existing tests cover the merged loop: dropping the channel check fails
one test, listing the unconverted Pipeline's Definition fails one, and
dropping the sync check fails three. All 382 tests pass, and the 981
recorded differential cases and the 240 strict and 240 loose object cases
are identical.

Flat construction ran 1.1% and 6.1% faster in the lower quartile in two
paired runs (11/14 and 13/14; main copy +1.4% and -0.0%, 2/14 and 10/14).
Nested array construction ran 11.5% and 4.7% faster (9/14 and 13/14;
main copy -1.5% and -0.6%). Trim/min construction, which has no
children, stayed with the control (-0.5%; main copy -2.2%).
[Records](experiments/valchecker-round-56-one-child-pass.json).

### Round 57: a list of the Steps one factory call configured

Status: retained. Every call of a configured operation, such as
`v.string()` or `minLength(3)`, opened a frame with a new WeakSet so it
could check that the factory returned a Step it configured during that
call. The frame is dropped when the call returns, so a plain list holds
those Steps no longer than the WeakSet did. The frame now keeps an array,
and the check looks the result up in it.

Existing tests cover the check: accepting any result fails two tests, and
accepting any result once some Step was configured fails the same two.
All 382 tests pass, and the 981 recorded differential cases and the 240
strict and 240 loose object cases are identical.

Trim/min construction ran 2.5% and 7.9% faster in the lower quartile in
two paired runs (10/14 and 15/20; main copy +3.2% and +4.1%, 5/14 and
8/20). Flat construction (-0.1%; main copy +0.2%) and nested array
construction (-1.1% and -2.2%; main copy +0.7% and -0.6%) stayed with the
control. [Records](experiments/valchecker-round-57-frame-list.json).

### Round 58: register a fresh Definition without the lookup

Status: rejected. `rememberRuntime` first looks up a runtime already
registered for the Step's Definition. For a Definition that the caller
froze in the same configuration (every configured Step and every nested
Pipeline) that lookup always misses. A separate `rememberFreshRuntime`
skipped it and read the Step's `definition` and `run` once. All 382
tests passed and the recorded cases were identical, but construction
stayed with the control in a paired run: flat -0.7%, nested array +0.5%
and trim/min +2.8% in the lower quartile (8/14, 7/14 and 6/14; main copy
-0.9%, -0.1% and +4.1%). [Records](experiments/valchecker-round-58-fresh-runtime.json),
[patch](experiments/valchecker-round-58-candidate.patch.txt).

### Round 59: array items in their own loop

Status: retained. `array()` walked its items through `visitIndexed`,
whose visitor returned a Result for every item, a fresh
`{ ok: true, value: undefined }` for each passing one. The array now runs
the same traversal itself: it reads the length once and each index once,
returns the first issue group under fail-fast, and collects every group
otherwise. A passing item now only pushes its value.

Existing tests cover the loop: dropping the fail-fast return fails two
tests, keeping only the first group under collect-all fails two, an
off-by-one path fails fourteen, and not keeping item values fails
twenty-four. All 382 tests pass, the 981 recorded differential cases and
the 240 strict and 240 loose object cases are identical, and a new
144-case array check (both policies, nested arrays and objects, holes,
array-likes and non-arrays) is identical.

Nested array execution ran 3.3% and 4.2% faster in the lower quartile in
two paired runs (10/14 and 11/16; main copy +1.9% and -1.9%). Its failure
path ran 4.8% and 3.2% faster (13/14 and 11/16; main copy +0.3% and
-0.0%). [Records](experiments/valchecker-round-59-array-loop.json).

### Round 60: return the Result the field check minted

Status: rejected. `validateDeclaredFields` returns `success(out)`, and
`object`, `looseObject` and `strictObject` then accepted `out` with
`success` again, so each passing object made two Results. A helper
returned the first Result when the Step accepted with the same core
helper, which every built-in kernel does. All 382 tests passed and the
recorded cases were identical, but execution stayed with the control:
flat +5.5%, nested array -0.3%, strict rtb +0.2% and loose -1.7% in the
lower quartile (6/12, 8/12, 6/12 and 8/12; main copy +4.8%, +2.9%, -0.6%
and -3.5%). [Records](experiments/valchecker-round-60-reuse-field-result.json),
[patch](experiments/valchecker-round-60-candidate.patch.txt).

### Round 61: list only the undeclared keys

Status: rejected. `strictObject` listed every own key and then kept the
keys outside the shape. A helper read the names and then the symbols, as
`listOwnKeys` does, and collected only the keys outside the set, so an
object with no extra key made no further array. Execution stayed with the
control: strict rtb -5.4% in the lower quartile (10/14) against a main copy
at -4.9% (8/14), and strict failure +0.7%.
[Records](experiments/valchecker-round-61-key-list-outside.json),
[patch](experiments/valchecker-round-61-candidate.patch.txt).

### Round 62: no per-call Result check in bound leaves

Status: retained, as an exception to the issue 31 rule against weakened
Result checks. The owner approved it on 2026-12-13 after a written
comparison of the gain and the costs. Bound leaf executors (built-in
factories registered through `bindInternalLeafHelpers`) now return their
kernel's Result without `verifyResult`, and a projected leaf no longer
checks that a failure came from its own `fail`. An own leaf still
requires a declared failure code. Custom Steps keep every check through the
generic leaf executor, and the registration stays internal. The internal
execution plan follows the interpreter: it does not check a bound leaf or a
nested Pipeline again at a step or child-handle boundary.

What changes: with a `then` on `Object.prototype`, a bound leaf no longer
throws and a getter there can no longer rewrite its Result; a bug in a
built-in kernel that returned a malformed Result would no longer throw at
that leaf. A new contract test runs every bound leaf (65 operations, with
a coverage check) over a wide input set and checks with its own oracle that
each call returns one fresh plain Result with exactly `ok` and `value` or
`error`, that a failure carries declared codes, and that `direct` and
`run` agree. Mutants that added a key, reused a cached Result, returned an
undeclared code or dropped a leaf from the list each failed it. The three
execution-plan tests that pinned the old then lookups were rewritten to the
new behaviour (they fail on main), including one that keeps the check for a
custom leaf. All recorded comparison cases (981-character record, 240
strict, 240 loose, 144 array) were identical. Paired lower quartiles:
trim/min -56.8% (14/14) and -41.2% (10/10), flat -24.4% (14/14), nested
array -13.6% (12/14), strict rtb -15.9% (10/10), loose -11.3% (10/10),
trim/min failure -30.1% (10/10), nested array failure -6.6% (9/10) and
flat failure -5.1% (6/10, within the control); the main copy moved
between -3.4% and +6.9%.
[Records](experiments/valchecker-round-62-trusted-leaf-results.json).

### Round 63: a start entry for trusted structures, again

Status: rejected. This retried Round 49 in a narrower form: only a
Pipeline that starts with a trusted structural Step (object,
strictObject, looseObject or array) entered it by value, through a
start entry kept apart from `direct` so that child handles and the
execution plan kept their Result checks. Results and `then` lookups were
identical to main on every recorded case. It was slower: flat-10 lower
quartile +20.6% and nested array +4.5% against a main copy of +7.1% and
-2.3%, and nested array construction +98% (the start entries sat in a
WeakMap). Profiles showed the bound string leaf no longer inlined into
the field loop. See the
[samples](experiments/valchecker-round-63-structural-start.json) and
[candidate patch](experiments/valchecker-round-63-candidate.patch.txt).

### Round 64: one prefixed issue without the empty rest

Status: retained. This retried Round 4's path-only variant, which was
within noise when the runtime was several times slower. `prependPath`
still reads its input through the iterator, but a single issue, the usual
case, now returns a one-element list without mapping and spreading the
empty rest, and further issues are prefixed in an index loop over the
fresh rest array. A new test pins the issue count to what the iterator
yields and checks that each call returns fresh issues; mutants that
skipped the second issue, returned the original issue, dropped the
prefix on later issues or took the single-issue path for two issues each
failed the authoring tests. All recorded comparison cases were identical.
Paired lower quartiles over 10 rounds: the benchmark suite's rtb failure
schema (a default fail-fast object with an invalid number) -27.4% (10/10),
nested array failure -17.2% (9/10), flat failure -15.0% (8/10, main copy
-6.9%), trim/min failure +0.9% and nested array success -0.6%, both within
the main copy.
[Records](experiments/valchecker-round-64-single-issue-path.json).

### Round 65: the Step's own helper reports a missing key

Status: retained, small. Object, strictObject and looseObject passed
`validateDeclaredFields` a closure, created on every call, that turned a
missing key into issues. They now pass their own fail helper, and the
field loop calls it with `missingKey` and the key, exactly as the closure
did. Mutants that changed the reported key, the code or the path each
failed the existing structure tests. All recorded comparison cases and
`then` lookup counts were identical. Paired lower quartiles over 10
rounds against the PR #82 runtime: rtb failure -5.9% (10/10, main copy
+1.0%, 3/10); flat-10, nested array, strict and loose rtb moved between
-9.1% and -1.4% with the main copy between -7.2% and -0.7%, so success
is within the control.
[Records](experiments/valchecker-round-65-missing-key-reporter.json).

### Round 66: a single group is the issue list

Status: retained. Object fields and array copied every failure through
`joinIssueGroups`, even a single group. That group comes from
`prependPath`, which always returns a fresh list that nothing else
holds, so a fail-fast failure and a collect-all failure with one group
now return it as the issue list. Several groups are still joined.
Mutants that returned the child's issues without the path, or only the
first of several groups, each failed the structure tests. All recorded
comparison cases and `then` lookup counts were identical. Paired lower
quartiles over 10 rounds against main with Rounds 64 and 65: rtb failure
-15.1% (10/10, main copy 4/10); nested array failure, flat failure,
strict failure and nested array success stayed within the main copy,
which moved between -11.9% and +5.1% in this noisy run.
[Records](experiments/valchecker-round-66-single-group.json).

### Round 67: the frame keeps the rest parameter list

Status: rejected. A factory call records its arguments in the
configuration frame as `Object.freeze([...params])`, a frozen copy of the
rest parameter array. That array is already fresh and nothing else holds
it, so the candidate froze it in place. A nested-array construction
profile put the copy at about 3% of the time, but paired construction
stayed with the control: trim/min -0.5% in the lower quartile (3/8)
against a main copy at -2.8% (5/8), flat-10 -3.1% (5/8) against -2.8%
(6/8), and nested-array +3.4% (3/8) against 0.0%.
[Records](experiments/valchecker-round-67-frame-params.json),
[patch](experiments/valchecker-round-67-candidate.patch.txt).

### Round 68: declared codes checked in an index loop

Status: retained. `requireDeclaredCode` checked a failure code with
`codes.includes(error.code)`. A trim/min failure profile put about 11% of
the time on that line. The code list is the frozen `Object.keys` of the
failure docs, so it holds only strings, and a strict comparison in an
index loop gives the same answer as `includes` for any code value. The
helper reads `error.code` once, as before, and still throws the same
TypeError for a missing error.

A new test returns the second of two declared codes and three failures
with no usable code (`undefined`, `null` and an error without a code);
throwing a property read error instead of the declared message for a
missing error fails it. Comparing only the first code fails 28 tests, an
off-by-one loop 178, and an inverted comparison 165. All 386 tests pass,
and the 981 recorded cases, the 240 strict and 240 loose object cases,
the 144 array cases and the 63 `then` lookup cases are identical.

Paired over ten rounds against main with Rounds 64 to 66: trim/min
failure -7.3% in the lower quartile (10/10) against a main copy at -0.2%
(4/10); rtb failure -2.9% (5/10), nested-array failure -0.2% (7/10) and
flat-10 failure +0.2% (6/10), all within the control.
[Records](experiments/valchecker-round-68-code-check.json).

### Round 69: direct child runtimes in the context-free record

Status: rejected. A reused structural kernel (Array and the three Object
steps) gets a frozen record of child handles; for a child with a direct
runtime each handle is `(value) => direct(value, context)`. The record
built for context-free calls is reused and stays internal, and every
kernel calls a handle with one argument, so the candidate put the direct
runtime itself in that record. Paired over ten rounds: flat-10 -4.3% in
the lower quartile (7/10) against a main copy at -2.1% (7/10),
nested-array -1.1% (4/10) against -10.5% (7/10), strict rtb +3.1% (4/10)
against -2.0% (5/10), and the loose rtb object +11.2% slower (2/10)
against +5.3% (4/10). The wrapper is likely what keeps each call site
monomorphic enough to inline.
[Records](experiments/valchecker-round-69-direct-handles.json),
[patch](experiments/valchecker-round-69-candidate.patch.txt).

### Round 70: bound failure helpers without a rest list

Status: rejected. The `fail` helpers bound once for trusted kernels (bound
leaves and reused structural kernels) took `(...args)` and passed the list
to `declaredError`. The candidate took the code and payload by position
and counted `arguments`, which keeps the `{ code }` and
`{ code, payload }` shapes, the code check and the projection in the same
order, and left the per-call helpers that custom callbacks see unchanged.
Paired over ten rounds against main with Rounds 64 to 68, every failure
stayed within the control: trim/min -1.0% (5/10) against +1.1%, flat-10
-0.4% (6/10) against +8.2%, nested-array -3.8% (6/10) against +6.3%, and
rtb +0.7% (6/10) against 0.0%.
[Records](experiments/valchecker-round-70-fail-arity.json),
[patch](experiments/valchecker-round-70-candidate.patch.txt).

### Round 71: strict own keys matched in declared order

Status: rejected. `strictObject` filters its own-key list through a set of
declared keys. When the list has the declared length and matches the
declared keys position by position, the keys are the same set (an own-key
list has no duplicates), so the candidate returned no extras without the
set lookups and filtered as before otherwise. The Proxy trap calls do not
change. Paired over ten rounds: the default strict rtb object 0.0% in the
lower quartile (5/10) against a main copy at +3.0% (1/10), the collect-all
strict rtb object -0.7% (8/10) against -0.8% (5/10), strict failure 0.0%
(3/10) against -3.6% (6/10), and the loose rtb control +1.7% against
+1.5%. Like Rounds 34 and 61, the extras listing is not where the strict
time goes.
[Records](experiments/valchecker-round-71-strict-order.json),
[patch](experiments/valchecker-round-71-candidate.patch.txt).

### Round 72: the private runtime record is not frozen

Status: rejected. `rememberRuntime` froze the record that the runtime slot
keeps on each Definition. The record never leaves the module and readers
only take single fields from it, so the candidate stored it unfrozen.
Paired over ten rounds against construction: trim/min -3.2% in the lower
quartile (7/10) against a main copy at +0.5% (7/10), flat-10 +0.1% (5/10)
against -0.2% (4/10), and nested-array -3.9% (7/10) against -2.9% (5/10).
A microbenchmark put one freeze of a small record near 30 ns, which is
too little against a construction of about 20 microseconds.
[Records](experiments/valchecker-round-72-runtime-record.json),
[patch](experiments/valchecker-round-72-candidate.patch.txt).

### Round 73: the Object shape snapshot built with plain writes

Status: rejected. The normalized shape snapshot was built with
`Object.fromEntries` over a mapped entry list. The candidate wrote each
normalized child with a plain assignment and fell back to a data
property definition for a key that `Object.prototype` already has, such
as `__proto__`, so no inherited setter runs. Reads of the caller's shape
and their order do not change. A microbenchmark of ten keys was about 25%
faster, but the profile put the whole snapshot at about 6% of a flat-10
construction, and two paired runs on a noisy host could not separate it:
flat-10 +12.2% and +1.4% in the lower quartile while the main copy moved
-2.5% and -15.3%, nested-array -4.1% and -17.9% against +7.6% and -20.9%.
[Records](experiments/valchecker-round-73-shape-snapshot.json),
[patch](experiments/valchecker-round-73-candidate.patch.txt).

### Round 74: the fluent builder's fresh Step list read in place

Status: rejected. `configurePipeline` copied its Step list through the
iterator before one pass over it. The fluent builder always passes a list
it made for that call alone, so the candidate read that list in place by
index and kept the copy, after the mode check, for a caller's list from
`createPipeline`. Paired over ten rounds: trim/min +3.2% in the lower
quartile (4/10) against a main copy at +13.1% (7/10), flat-10 +10.3%
(5/10) against +7.4% (5/10), and nested-array +14.4% (3/10) against
-0.5% (3/10). The host was noisy during this batch, so a gain of a few
percent could not be seen either way.
[Records](experiments/valchecker-round-74-builder-steps.json),
[patch](experiments/valchecker-round-74-candidate.patch.txt).

## Round sequence

- **1. Child dispatch.** Check whether context-free Object and Array can
  reuse their own handle map. Start from the six-adapter
  [baseline](experiments/validator-suite-baseline.json). The first
  candidate lowered warm 10-field Object and nested success by about 24%
  in paired measurements. Flat construction was 7.8% slower in that
  first pass. Keep construction in the confirmation set.
- **2. Synchronous leaf wrappers.** Compare setup-bound helpers for
  trusted leaf kernels with the existing wrapper. Use standalone string
  and text, plus flat and nested workloads that repeatedly invoke those
  leaves. Keep custom authoring behavior and Result verification.
- **3. Object output construction.** Once dispatch effects are measured,
  profile safe staging and materialization. Keep all declared-field
  getter, key and output descriptor behavior.
- **4. Issue traversal.** Compare single-issue and multi-issue construction,
  focusing on tail failure and nested failure. Consider lazy storage once
  the cost has been isolated. Round 4 rejected the tested variants;
  the runtime remains the Round 3 version.
- **5. Pipeline configuration.** Remove duplicate ownership registration
  and freezing of the private intermediate Pipeline property record.
  Retain the measured candidate subject to full validation.
- **6. Root dispatch.** Skip empty Pipeline construction on normalized
  auto-factory root calls and root.use only; retain native receiver and
  prototype-assignment fallback. Retain subject to full validation.
- **7. Local ownership.** Reject lazy additional-Step WeakSet.
- **8. Child normalization.** Reject empty-map/key enumeration shortcut.
- **9. Definition shape.** Retain fixed literal for ordinary metadata subject to full validation.
- **10. Reference checks and nested children.** Retain the cached
  binding check and direct nested synchronous Pipeline children, subject
  to full validation.
- **11. Child handle verification.** Retain: direct nested Pipeline
  Results are already verified.
- **12. Pipeline verification.** Retain: owned synchronous runs verify
  their own Results; asynchronous Pipelines are unchanged.
- **13. Bound trim and minLength.** Retain: trusted own and projected
  text leaves share setup-bound helpers; Result and code checks stay.
- **14. Bound structural failure helpers.** Reject: failure paths gained
  about 11%, but nested construction regressed in four of five runs.
- **15. Implementation source storage.** Retain: one private association
  per configured Step; trim/min and nested construction 11% to 15% faster.
- **16. Pipeline ownership brand.** Retain: a private field replaces the
  Pipeline WeakSet; construction 8% to 16% faster.
- **17. Step ownership brand.** Reject: not separable from the control.
- **18. Runtime slot.** Retain: a private field on each Definition
  replaces the runtime WeakMap; construction about 50% faster.
- **19. Step ownership brand, again.** Retain: after Round 18 the Step
  brand makes construction 10% to 13% faster.
- **20. Empty child records.** Retain: leaf Steps share a private empty
  child map; construction 11% to 22% faster.
- **21. Fluent Pipeline constructor.** Reject: not separable from the
  control.
- **22. First Step in the factory frame.** Reject: no signal; Round 7
  still stands.
- **23. Direct first leaf.** Retain: a synchronous Pipeline calls its
  first bound leaf without building the incoming Result; trim/min about
  41% faster, construction not separable.
- **24. Direct child as shared handle.** Reject: not separable from the
  control.
- **25. Bound structural failure helpers, again.** Retain: nested failure
  15% faster, construction within the control.
- **26. Output factory per Object shape.** Reject: within the control.
- **27. Index loops for internal issue groups.** Retain: flat failure
  33% and nested failure 20% faster, 16 of 16 rounds each.
- **28. The same join for the other structures.** Retain: union, tuple,
  strictObject and record failures 17% to 30% faster.
- **29. Child roles replaced in place.** Retain, small: flat ten-field
  construction 4% to 6% faster, everything else within the control.
- **30. One pass when a Pipeline is configured.** Retain: trim/min
  construction about 7% to 9% and nested construction about 4% faster.
- **31. Plain assignments for the fluent Pipeline.** Retain: trim/min
  construction about 7%, flat and nested construction about 5% faster.
- **32. Recursive references read children in place.** Retain: about
  12% fewer instructions per flat construction, 1% to 3% for the others.
- **33. strictObject reuses child handles.** Retain: about 40% fewer
  instructions per strict call; strict-failure about 27% faster.
- **34. Strict extras without a filtered copy.** Reject: no change in
  instructions per call.
- **35. Own-key enumeration for strictObject.** Reject: 19% fewer
  instructions, but a Proxy's `ownKeys` trap would run twice.
- **36. boolean binds its leaf helpers.** Retain: the rtb loose object
  about 20% faster in paired timing, strict about 7%.
- **37. Other closed primitives bind their leaf helpers.** Retain:
  bigint, symbol, unknown and never; an object of them about 50% faster.
- **38. Numeric and length refinements bind their leaf helpers.** Retain:
  eleven refinements; a refined object about 32% faster.
- **39. Dependent primitives and text affixes bind their leaf helpers.**
  Retain: six leaves; an object of them about 38% faster.
- **40. Format checks bind their leaf helpers.**
  Retain: sixteen format checks; an object of five about 24% faster.
- **41. Collection, instance and date checks bind their leaf helpers.**
  Retain: twelve checks; an object of them about 43% faster.
- **42. Conversion, JSON and oneOf steps bind their leaf helpers.**
  Retain: eleven steps; an object of them about 28% to 34% faster.
- **43. Bound leaves reuse one helper context.** Reject: slower on
  success paths, likely because V8 already removes the fresh context.
- **44. Object fields call their handles from a list.** Retain: flat,
  rtb loose and rtb strict objects about 8% to 14% faster.
- **45. looseObject reuses child handles.** Retain: a looseObject of ten
  strings about 50% faster.
- **46. Own keys of internal copies.** Retain: construction about 2% to
  5% faster.
- **47. Nested Pipeline Definition without a spread.** Retain:
  construction about 2% to 4% faster.
- **48. strictObject lists own keys in two calls.** Retain by owner
  decision: Round 35's change, accepting two Proxy trap calls; the strict
  rtb object about 32% faster.
- **49. Direct entry for trusted structures.** Reject: rtb loose about
  5% faster, but flat and nested-array objects 9% to 12% slower.
- **50. Fixed literal for dependent Definitions.** Retain: nested-array
  construction about 10% and refined construction about 4% faster.
- **51. Last evidence read by index.** Reject: construction 2% to 4%
  faster, within the main copy's spread.
- **52. One-step Pipeline children call their Step directly.** Reject:
  flat-10 between 7% and 1% faster, nested-array 5% to 8% slower, all
  within noise.
- **53. Fixed call sites for three-step Pipelines.** Retain: trim-min
  about 17% and nested-array about 5% to 8% faster.
- **54. Skip reference lookups before any unresolved reference.** Retain:
  construction about 4% to 9% faster.
- **55. Boundary summary only when a Pipeline is nested.** Retain:
  trim/min construction about 12% faster.
- **56. One pass over a Step's children.** Retain: flat and nested
  construction about 1 to 11% faster.
- **57. A list of the Steps one factory call configured.** Retain:
  trim/min construction about 3 to 8% faster.
- **58. Register a fresh Definition without the lookup.** Reject:
  construction within the control.
- **59. Array items in their own loop.** Retain: nested array execution
  about 3 to 5% faster, success and failure.
- **60. Return the Result the field check minted.** Reject: execution
  within the control.
- **61. List only the undeclared keys.** Reject: execution within the
  control.
- **62. No per-call Result check in bound leaves.** Retain (owner-approved
  exception to issue 31): trim/min about 40 to 57% faster, flat about 24%,
  nested array about 14%, strict and loose objects about 11 to 16%.
- **63. A start entry for trusted structures, again.** Reject: flat and
  nested array 5% to 21% slower, construction about twice as slow.
- **64. One prefixed issue without the empty rest.** Retain: rtb failure
  about 27% and nested failure about 17% faster; flat failure 8% to 15%.
- **65. The Step's own helper reports a missing key.** Retain, small:
  rtb failure about 6% faster, success within the control.
- **66. A single group is the issue list.** Retain: rtb failure about
  15% faster, other failures within the control.
- **67. The frame keeps the rest parameter list.** Reject: construction
  within the control.
- **68. Declared codes checked in an index loop.** Retain: trim/min
  failure about 7% faster, other failures within the control.
- **69. Direct child runtimes in the context-free record.** Reject: the
  loose rtb object about 11% slower, the rest within the control.
- **70. Bound failure helpers without a rest list.** Reject: failures
  within the control.
- **71. Strict own keys matched in declared order.** Reject: strict
  objects within the control.
- **72. Unfrozen private runtime record.** Reject: construction within
  the control.
- **73. Object shape snapshot with plain writes.** Reject: within the
  control on a noisy host.
- **74. Fluent builder's Step list read in place.** Reject: within the
  control on a noisy host.

## Refactor passes

After a batch of retained rounds, a refactor pass tidies the code those
rounds touched without changing behavior. Each pass must leave unit
tests, the 981-case Result comparison and `pnpm check` unchanged, and a
paired measurement against main decides whether a simplification stays.

### Pass 1: after Rounds 16 to 23

Kept: each ownership mark class (runtime slot, Step and Pipeline) has
its own comment, and `RuntimeSlot.get` and `set` are called directly
instead of through the `runtimeReferences` object left from the
WeakMap. Results were identical and the paired measurement was neutral
(every scenario within the control).

Measured and not kept, because both simplifications slowed hot paths:

| Candidate | trim-min | flat-10 | Faster rounds (trim-min) |
|---|---:|---:|---:|
| One shared bound leaf helper | +14.0% | +4.5% | 1/16 |
| Also one start function for both Pipeline branches | +18.8% | +7.2% | 1/16 |

The control moved -3.3% and +2.8%. The duplicated bound leaf executors
and Pipeline branches now carry a comment that says why they stay
separate. [Samples](experiments/valchecker-refactor-1.json).

### Pass 2: after Rounds 24 to 27

Rounds 24 and 26 were rejected and left no code. Round 25 added a second
opt-in for trusted built-in factories, `reuseInternalChildHandles`, as a
copy of `bindInternalLeafHelpers`: both check the operation identity,
throw `unregistered factory` and add the identity to a lazily created
set. Both now use one `trustedOperations()` helper, and each keeps its own
set. Round 27's `joinIssueGroups` needed no change.

Results were identical across the 981 cases and `pnpm check` passed. In
12 paired rounds every scenario stayed within the identical control,
including construction, which is the only path that asks the sets
(construct-flat-10 +6.7% with 7/12 rounds faster, control -1.0% with
9/12). [Samples](experiments/valchecker-refactor-2.json).

### Pass 3: after Rounds 28 and 29

Round 28 only swapped calls and needed no change. Round 29 left the
children block reading the spread copy through non-null assertions in
two places and choosing between the shared empty map and the copy after
the fact. The role list and the frozen map are now built inside one
branch for Steps with children; Steps without children keep the shared
empty map and role list.

Results were identical across the 981 cases and `pnpm check` passed
(366 tests). In 10 paired rounds every scenario stayed within the
identical control (construct-flat-10 -1.3% with 6/10 rounds faster,
control -2.7% with 7/10). [Samples](experiments/valchecker-refactor-3.json).

### Pass 4: after Rounds 30 to 33

Rounds 30, 32 and 33 needed no change: each left one loop, one helper or
one registration with its comment. Round 31 turned the `use` method into
a destructured method definition so that it keeps the name `use` and no
`prototype` property, which a test checks but the code did not explain.
It now has a comment. No executable code changed, so no paired
measurement was needed; tests, the 981-case comparison and `pnpm check`
were run as usual.

### Pass 5: after Rounds 36 to 38

Rounds 36 to 38 registered sixteen built-in leaves with
`bindInternalLeafHelpers` and gave each the same two-line comment
restating the binding condition. The condition already sits once above
`bindInternalLeafHelpers` in `internal/core.ts`, so the sixteen copies
were removed. The built JavaScript is unchanged apart from comments, so
no paired measurement was needed; 371 tests and `pnpm check` passed.

### Pass 6: after Rounds 39 to 42

Rounds 39 to 42 added three test files next to the existing bound-leaf
test, and each repeated the same two loops: a direct runtime for every
step and an unchanged incoming failure. The four files are now one
`src/validation/bound-leaves.unit.test.ts` with a local
`assertBoundLeaves` helper that runs both checks. Every exact-result
assertion is kept as it was. The primitive test now also checks
`boolean` passes an incoming failure through, which it already did.
Removing one binding (`uuid`) still fails the merged test. No runtime
code changed; 375 tests and `pnpm check` passed.

### Pass 7: after Rounds 43 to 46

Rounds 44 to 46 left `object`, `strictObject` and `looseObject` each
repeating the same three configuration lines: normalize the shape, list
its keys with `ownKeysOfCopy` and create the field handle list. They now
call one `prepareObjectShape` in `object-fields.ts`, and
`normalizeObjectShape` is private to that file. `strictObject` still
freezes its key list in place, because it publishes it as `expectedKeys`.

A first version froze the key list for all three steps. The built field
loop was unchanged, yet the flat object read 11.1% slower in all 10
paired rounds: a frozen array has a different elements kind. The final
version leaves the list unfrozen for `object` and `looseObject`, as
before, and two paired runs read the flat object at +3.4% and -2.7%,
within the control. All 379 tests pass, the 981 recorded, 240 strict and
240 loose differential cases are identical, and the built execution code
of the three steps is unchanged.
[Records](experiments/valchecker-pass-7-object-shape.json).

### Pass 8: after Rounds 47 to 50

No code change was needed. Round 47 left one private `useDefinition`
helper whose two literals are the point of the round and carry a comment.
Round 48 renamed the Round 46 helper to `listOwnKeys` and rewrote its
comment to name the one caller value it may read, so no stale reference
to package-made copies remains. Round 49 was rejected and left no code.
Round 50 added a second fixed Definition literal next to Round 9's, under
one comment that covers both. Repeating the shared fields through a helper
would bring back the intermediate object the rounds removed.

The [six-adapter suite](experiments/valchecker-round-50-validator-suite.json)
was re-run on main after Round 50 and verified all 180 cells. The measured
artifact SHA-256 is
`35da408486b29748034ca821e40204c0744989877189cecabe65cbdc7441580b`.

### Pass 9: after Rounds 51 to 55

Round 55 had left the nested Pipeline Definition built across two places:
`asStep` read the last evidence and summarized the boundary in one long
expression, and `useDefinition` assembled the literal. `useDefinition`
now takes only the mode and the Pipeline Definition, reads both values
itself and returns the frozen Definition, so `asStep` names one call.
The reads happen in the same order and only when `asStep` is called.
Rounds 53 and 54 left a new executor branch and a flag that each carry
their own comment; Rounds 51 and 52 left no code.

The 981 recorded differential cases are identical and the full local
check passes. Paired construction of flat, nested array and trim/min
stayed within the identical main copy (10 rounds).

The [six-adapter suite](experiments/valchecker-pass-9-validator-suite.json)
verified all 180 cells. Its nested-array cell read 856 ns against 681 ns
after Round 53; a paired run of the two builds put nested-array 1.5% and
the strict rtb object within the control, so that cell settled in its
slower state. The measured artifact SHA-256 is
`8d3f2968dc865d02b5922d159346c8ca35337de484aad748ae561f325ad575b0`.

### Pass 10: after Rounds 56 to 60

Round 56 left the frozen `children` entries built under a non-null
assertion on the list it collects. The list exists exactly when the Step
has a child source, and the array is still fresh when it has none, so the
Definition now freezes `childEntries ?? []`. Round 57 changed a field type
and three calls, Round 59 replaced one function body, and each carries its
own comment; Rounds 58 and 60 left no code.

The 981 recorded differential cases, the 240 strict and 240 loose object
cases and the 144 array cases are identical, and the full local check
passes.

The six-adapter suite verified all 180 cells twice
([run 1](experiments/valchecker-pass-10-validator-suite.json),
[run 2](experiments/valchecker-pass-10-validator-suite-run-2.json)). The
host ran slower than for pass 9 across every adapter, and the two runs
moved single cells by up to half for every adapter (valchecker strict rtb
540 and 821 ns), so the paired runs above remain the measure of each
round. The measured artifact SHA-256 is
`3b181648f953ee7453550c10c3831b476038bcb71d93e49bdfab78d9b6b0e7e8`.

### Pass 11: after Rounds 61 to 74

Round 66 wrote the same single-group shortcut in Object fields and in
Array, each with its own comment. One internal helper,
`joinFreshIssueGroups` in the structures' shared module, now holds that
shortcut and its reason, and Object fields and Array call it; the fail-fast
returns keep a one-line comment. The comment on the own bound leaf
executor said that only the helper context is shared, which no longer
described the code after Round 62; it now says that the fail helper is
created once per configured Step. Rounds 62, 64, 65 and 68 each changed
one function and carry their own comments; the other rounds left no code.

The 981 recorded differential cases, the 240 strict and 240 loose object
cases and the 144 array cases are identical, and the full local check
passes. Paired over ten rounds on the failure paths that use the helper,
every scenario stayed within the identical control: flat-10 failure
+1.1% in the lower quartile (4/10) against +0.5% (4/10), nested-array
failure +0.8% (6/10) against +0.2% (6/10), and the fail-fast rtb failure
-1.8% (7/10) against -0.8% (7/10)
([records](experiments/valchecker-pass-11-paired.json)).

The six-adapter suite verified all cells twice on the merged pass
([run 1](experiments/valchecker-pass-11-validator-suite.json),
[run 2](experiments/valchecker-pass-11-validator-suite-run-2.json)) on a
different and quieter host than pass 10 (Xeon at 2.30 GHz). Averaged over
both runs, stepweave against the faster of Valchecker and Valibot was
0.70 on trim/min, 0.96 on flat-10, 1.16 on string, 1.18 on flat-10
failure, 1.50 on nested-array, 1.26 on the rtb object, 1.22 on its
failure and 1.54 on its strict form; construction was 2.6 to 3.7 times
Valchecker. Normalized to Valchecker in the same run, execution is 4.6 to
16.7 times faster and construction about 11 times faster than in the
[baseline](experiments/validator-suite-baseline.json). The measured
artifact SHA-256 is
`58e944d0704877a956c0ce4a37450f7ba9667e962c1957e57441dfc66ea98ea2`.

## Next experiment

The remaining per-field work is the bound leaf invocation (a fresh helper
context, which Round 43 showed is cheaper than a shared one; Round 62
removed its per-call Result check), the multi-child
executor's per-call `fail` and `failWith` closures and helper context, and
`validateDeclaredFields` (the declared output copy and keyed store; Round 44
replaced the keyed handle lookup with a list). Valchecker calls a prepared array of property executors and writes
into a plain object. Round 14 bound the multi-child failure helpers but slowed
nested construction; revisit it only in a construction-neutral form.
Then look for other trusted leaves that still use the generic leaf
wrapper and appear in common chains. After Round 15, construction still
spends most of its time in garbage collection and in the remaining
private registrations. Round 18 moved the runtime record into a
private slot on each Definition. Round 19 then replaced the Step
WeakSet, and Round 20 removed per-leaf child bookkeeping. Garbage
collection is now about 4% of construction. Round 23 removed the incoming
Result for a first bound leaf. Later Steps in a Pipeline still receive
the previous Result, and generic leaves still build a helper context per
call. The next candidates are the
fluent builder, which rebuilds the whole Pipeline (snapshot, ownership
checks, Definition list, runtime list and boundary summary) on every
`use`, and the remaining per-Step allocation.
Construction remains about 5 to 14 times slower than Valchecker; build
a longer construction harness before testing a construction factor. No weakening of ownership, callback Result checks,
immutability or public metadata is authorized beyond the bound-leaf
exception the owner approved in Round 62; custom Steps, structural Steps
and asynchronous Pipelines keep their checks.

The owner accepted a stop rule for this interpreter phase on
2026-12-13. The rounds stop when every execution scenario of the
six-adapter suite, success and failure, is within 1.2 times the faster of
Valchecker and Valibot and construction is within 2 times Valchecker, or
after two consecutive batches of about five rounds in which no retained
round gains 5% or more on a suite scenario. Ideas that change observable
behavior go to the owner first and do not count as rounds. After the stop,
a compiled tier can be evaluated, which would first need the owner to
change the issue 31 direction. Rounds 63 to 66 formed the first batch
(Rounds 64 and 66 gained more than 5%), and Rounds 67 to 71 the second
(Round 68 gained about 7% on trim/min failure), so neither batch counts
toward the second condition. The third batch began with Rounds 72 to
74, none retained; the host was noisy for Rounds 73 and 74, so a gain
of a few percent could not be resolved there.

On 2026-12-14 the owner ended the interpreter rounds after Rounds 72 to
74, before the stop rule's second condition was reached. A side-by-side
profile of nested-array against Valchecker put the remaining gap in
places the rules keep: a fresh helper context per bound leaf call (Round
43 showed that sharing one is slower), the template copy that keeps
inherited setters from running on output (Round 3), the freezing of
public metadata at construction, and the private execution plan, which
issue 31 keeps unwired. A compiled tier, or wiring that plan, needs the
owner to change the issue 31 direction first.

These rounds are experiments. Each recorded outcome should identify its
source pointers, correctness checks, measured impact and adoption status.
