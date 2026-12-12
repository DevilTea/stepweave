# Non-JIT configured-Step construction preflight (2026-12-12)

Status: preliminary profile and candidate sequence, no Step runtime
change. Based on the Round 6 packed candidate SHA-256
b59994105553c4b5c5944174c951b0f31fc449c483a6b86fdb2a4961035a25ca.
Four short Node 24.20.0 CPU profiles sampled at 250 µs intervals. Each
profile uses the same construction-decomposition probe; self-time
includes process setup and GC. These are not causal savings estimates.

| Scenario | Frame | Profile self time |
|---|---|---:|
| step-string | step src-BNkmgblQ.mjs:271 | 41.9% |
| step-string | (garbage collector) :0 | 23.3% |
| step-string | rememberRuntime src-BNkmgblQ.mjs:80 | 20.7% |
| step-string | wrapped src-BNkmgblQ.mjs:408 | 3.6% |
| root-string | (garbage collector) :0 | 31.9% |
| root-string | step src-BNkmgblQ.mjs:271 | 24.4% |
| root-string | rememberRuntime src-BNkmgblQ.mjs:80 | 10.6% |
| root-string | configurePipeline src-BNkmgblQ.mjs:563 | 8.2% |
| direct-flat-steps | step src-BNkmgblQ.mjs:271 | 35.2% |
| direct-flat-steps | (garbage collector) :0 | 27.2% |
| direct-flat-steps | rememberRuntime src-BNkmgblQ.mjs:80 | 11.9% |
| direct-flat-steps | makeShape construction-decomposition.mjs:11 | 5.1% |
| root-flat | (garbage collector) :0 | 24.5% |
| root-flat | step src-BNkmgblQ.mjs:271 | 19.2% |
| root-flat | rememberRuntime src-BNkmgblQ.mjs:80 | 18.2% |
| root-flat | asStep src-BNkmgblQ.mjs:578 | 4.0% |

The profile reinforces the [Round 6 follow-up](valchecker-transfer-notes.md#next-experiment):
first isolate configured-Step authoring and ownership from the already
improved root dispatch. The source shows a new WeakSet allocated for each
factory invocation even when exactly one Step is configured. A first
candidate can keep the first configured object by identity and allocate
a private set only for additional configured objects. Preserve every
currently accepted return, multiple Steps, reentrant invocations,
exceptions and rejection of stale or foreign Steps; capture the frame
before observable configuration getters or callbacks. Measure in
isolation before attempting empty-child normalization, private runtime
association storage, diagnostic callback-source storage or recursive
reference initialization. No weakening of the public contracts is
authorized.

Evidence: [profile summary](experiments/valchecker-round-07-construction-profile.json).
To repeat, extract the exact Round 6 dist to root/, copy
construction-decomposition.mjs.txt from experiments without the .txt
suffix, and run each case (step-string, root-string, direct-flat-steps,
root-flat) with STEPWEAVE_DIST=./root node --cpu-prof
--cpu-prof-interval=250 construction-decomposition.mjs CASE.

## Round 5–6 cumulative confirmation

An additional independent, four-batch paired measurement compares exact
Round 3 and Round 6 tarballs directly (104 cells). Do not infer aggregate
improvement by multiplying previous relative changes. Mean of per-batch
medians, ns/op:

| Construction scenario | Round 3 | Round 6 | Change |
|---|---:|---:|---:|
| step-string | 3216.9 | 3073.9 | -4.4% |
| root-string | 6574.1 | 4974.5 | -24.3% |
| root-use-cached | 2375.6 | 998.4 | -58.0% |
| root-use-pipeline | 3704.1 | 2348.5 | -36.6% |
| root-flat | 147462.6 | 117431.3 | -20.4% |
| root-flat-cached-shape | 40637.1 | 33260.3 | -18.2% |
| append-cached | 1175.9 | 904.7 | -23.1% |
| create-root | 7586.3 | 7912.6 | +4.3% |
| native-root | 2304.1 | 1903.9 | -17.4% |

| Additional control | Round 3 | Round 6 | Change |
|---|---:|---:|---:|
| construct-text | 20178.0 | 16092.8 | -20.2% |
| construct-flat | 143163.8 | 117262.3 | -18.1% |
| flat | 1711.0 | 1753.3 | +2.5% |
| nested | 2505.3 | 2579.0 | +2.9% |

Repeated schema construction benefits are consistent. Registry root
creation retains the small setup trade-off; warm control results varied
+2.5% (flat) and +2.9% (nested) in this confirmation. They should not
be attributed to a runtime change without further evidence. Continue
to include execution controls in following rounds.

Evidence: [cumulative confirmation](experiments/valchecker-round-05-06-cumulative-confirmation.json).

## Recovery of the Round 7 experiment

The first Round 7 run compared the exact Round 6 packed build against a
candidate that kept its first configured Step identity and lazily
allocated a set for additional Steps. It completed 96 construction and
88 execution cells. The temporary worktree and raw samples were lost
when the VM's temporary directory was cleared. The following construction
means of four process medians were recorded in the work conversation
before that loss; they are a summary, not the missing original raw data.

| Scenario | Round 6 ns/op | Frame candidate ns/op | Change |
|---|---:|---:|---:|
| step-string | 3343.8 | 3614.1 | +8.1% |
| step-number | 3147.9 | 3592.7 | +14.1% |
| multiple-steps | 10583.2 | 10638.9 | +0.5% |
| empty-pipeline | 869.0 | 871.0 | +0.2% |
| root-string | 4813.1 | 4506.9 | -6.4% |
| root-use-cached | 979.7 | 946.0 | -3.4% |
| root-use-pipeline | 2345.2 | 2382.0 | +1.6% |
| append-cached | 908.2 | 914.0 | +0.6% |
| as-step | 1343.8 | 1355.4 | +0.9% |
| direct-flat-steps | 45077.3 | 45362.2 | +0.6% |
| root-flat | 119710.7 | 120223.7 | +0.4% |
| root-flat-cached-shape | 32126.5 | 32507.8 | +1.2% |

The direct string and number slowdowns appeared in all four pairs.
The original execution summary was not recovered; no execution effect is
inferred from it. The baseline and candidate were reconstructed in a
persistent worktree, reproducing both original tarball hashes exactly:
`b59994105553c4b5c5944174c951b0f31fc449c483a6b86fdb2a4961035a25ca`
and `c4861835629a8abb2f7fd32ce8637d82e5e78b4f440503f4e95edb60addd8570`.
The subsequent ablation reruns both builds and adds the independent
Round 8 child-normalization candidate. Future uncommitted experiment
artifacts should remain outside the VM temporary directory until recorded.
