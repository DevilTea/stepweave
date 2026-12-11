# Non-JIT construction preflight (2026-12-12)

Status: preliminary investigation for the next optimization round. No
candidate or runtime change adopted. The [accepted interpreter-first
priority](decisions.md#interpreter-first-performance-accepted-2026-12-12)
defers code generation while ordinary runtime gaps remain.

Source: a52a580, retained Round 3 exact packed artifact. 36 isolated cells,
four rotated batches, 256 retained configured nodes. Each cell verifies
its native execution result before timing. These are different public
construction workloads, not equivalent implementations of the same
operation, so the differences cannot be interpreted as causal savings.

| Scenario | ns/op |
|---|---:|
| step-string | 3092.7 |
| empty-pipeline | 1125.5 |
| root-string | 6511.2 |
| root-use-cached | 2348.2 |
| append-cached | 1161.6 |
| as-step | 1363.6 |
| direct-flat-steps | 45549.2 |
| root-flat | 154522.9 |
| root-flat-cached-shape | 39124.6 |

A short initial CPU profile attributed substantial self-time to GC,
rememberPipeline, rememberRuntime and configured step creation. The
source confirms that createBuilderCore.build creates a frozen owned
Pipeline in makePipeline, then copies its public properties into a
second frozen owned object using the fluent prototype. Root dispatch
also creates an empty builder before invoking a configured method.
These are candidates for construction improvements, not proof that
ownership checks or public snapshots can be removed; a custom registry
method can observe its receiver and reenter or retain it.

First candidate: remove only the unnecessary private intermediate
Pipeline object/ownership registration while constructing the final
fluent object; preserve observable public identity, property
descriptors, freeze, execute/asStep behavior, and recursive context.
Then isolate root dispatch separately. Measure construction, first-use,
well-established execution, bundle and type/contract regressions.

Evidence: [raw preflight](experiments/valchecker-round-05-construction-preflight.json).
For the probe, extract the retained packed dist to round3/ and copy
the two construction-decomposition .mjs.txt files without the .txt
suffix into the same directory; run node construction-decomposition-run.mjs.
