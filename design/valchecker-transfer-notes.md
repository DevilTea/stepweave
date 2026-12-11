# Valchecker implementation notes for Stepweave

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
  the cost has been isolated.

These rounds are experiments. Each recorded outcome should identify its
source pointers, correctness checks, measured impact and adoption status.
