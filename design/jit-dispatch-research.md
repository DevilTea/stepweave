# Dispatch unrolling experiment (2026-12-11)

Status: isolated research, not a public API or accepted implementation design.

Baseline: main e369f351, Node 24.20.0, AMD Ryzen 5 3600. Existing
sync Pipeline dispatch iterates Steps, calling the owned runtime and verifying
the Result at each boundary. Prototype generates a fixed positional template
with new Function, using only bounded integer indexes, and invokes the same
owned runtimes. No names, parameters or callback source enter executable code.
It caps unrolling at 256 Steps and falls back on async mode, opted-out codegen,
or EvalError (e.g. CSP). Recursion remains inside existing execution.

Verification: matched complete Results on identity, text, recovery, raw,
nested and recursive pipelines; tested callback execution order and skipping,
exception identity, malformed thenable Results, Promise payload preservation,
unowned pipelines, unbound recursive reference and cyclic input, hostile
operation names, asynchronous and CSP fallback. This is runtime evidence,
not a production type contract or exhaustive differential test.

Median ns/op across nine alternating 120 ms samples after warmup:

| Workload | Interpreter | Unrolled | Speedup |
|---|---:|---:|---:|
| 1 transform | 124 | 67 | 1.85x |
| 5 transforms | 410 | 346 | 1.19x |
| 10 transforms | 755 | 656 | 1.15x |
| 50 transforms | 4108 | 3431 | 1.20x |
| 100 transforms | 6651 | 6618 | 1.01x |
| text success | 899 | 811 | 1.11x |
| text failure | 981 | 905 | 1.08x |
| nested success | 2689 | 2642 | 1.02x |

Compilation measurements (1.4–14.9 microseconds) use repeated identical
templates and may benefit from engine source caching; not cold compile
latency. See raw samples in experiments/jit-dispatch-results.json.

Reproduce from repository root (after pnpm install):

    cp design/experiments/jit-dispatch-runner.mjs.txt .jit-run.mjs
    node .jit-run.mjs
    rm .jit-run.mjs

Recommendation: do not promote pure dispatch unrolling as a production JIT.
The structural validation speedup is negligible in this experiment, while
risk and codegen overhead remain. Profile structural traversal and Result
allocation first. Explore a non-codegen execution plan and built-in structural
specialization (private identity, no parsing arbitrary source), with a single
execution path per input and identical failure ordering, paths, getter/callback
effects, exceptions and collection snapshots. Compare cold construction and
steady-state runtime separately; retain interpreter fallback for CSP and async.

Zod 4.6 provides an explicit compile API using generated code and documents
interpreter fallback on failed inputs; refinements or transforms can run twice.
Stepweave cannot silently duplicate observable effects to reconstruct failures.
See https://zod.dev/compilation .

Follow-up: [Valchecker performance retrospective](valchecker-performance-retrospective.md) compares the legacy implementation and its independent-process benchmark methodology.

Follow-up: [Structural execution plan and JIT](structural-jit-research.md) evaluates a bounded trusted built-in graph with separate closure and codegen implementations, full differential verification and lifecycle costs.
