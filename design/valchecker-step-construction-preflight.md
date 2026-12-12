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
