# Structural and collection execution optimization (2026-12-11)

Status: measured implementation candidate. Baseline: b76e2a69cdd99d6dd323cfd2ece09e58bbd0b568 (merged PR #17). This is a second, independent wave; do not multiply ratios from different runs or claim competitor parity.

## Selection and rejected variants

- Shared indexed visitor returning undefined on success instead of an allocated Result wrapper: mostly within 4%; rejected.
- Direct Array and Tuple traversal keeping their original length, ordered reads and failure projection: 0–6% improvements with a nested-success regression; rejected rather than duplicate traversal and policy logic.
- Extend the leaf executor to all synchronous non-case own/project steps, with a specialized one-child handle map: improved nested object/array and multi-issue union workloads, but regressed some ordinary Array and Set successes, string failure, short text pipeline or construction across initial, compact and combined variants. Rejected broad executor.
- Store collision owner indexes rather than per-destination source/index objects. Isolated against core-compact, Map success improved 7%; 100-item Set regressed 7%. MapKeys is not eligible for the index-only route: its custom iterable can yield externally mutable entry arrays, and a later callback could mutate the earlier key. Regression test preserves the originally read key.
- Narrow multi-child project specialization and index markers: array/leaf regressions disappeared, but Set collect-all had +8% latency when sharing a generic marker/index helper. Split the index-only claim helper from the unchanged original claim helper; retain the original Set and mapKeys implementation. Final confirmation below.

## Retained design

Select a private execution path only for synchronous, non-case, success-channel project-policy steps with more than one configured child. Child maps remain fresh and frozen, and handles fresh per invocation, including lexical execution context. Capture each child at handle creation, verify each child result, and maintain invocation-local projected-failure provenance. Skip incoming failure by identity and preserve declared own code checks, exceptions and recursive reference guards. Leaf path remains unchanged; all other channels, async, case, forward, ordinary and single-child paths are unchanged. No new public API, policy, dependencies or JIT.

Record, Map and the Set branch of mapItems use a numeric index in their first-owner map; original private stable snapshot supplies the source on a collision. claimIndex preserves native SameValueZero and distinguishes index zero from absence. Map reserves a destination only after both children succeed; Record still canonicalizes keys and tracks encountered destinations; mapItems keeps native snapshot semantics. Set and mapKeys retain the original claim helper. No traversal changes and no deferred snapshot: snapshot semantics are required even on fail-fast.

## Benchmark methodology

Node 24.20.0, pnpm 10.34.4, AMD Ryzen 5 3600 VM. Same process-per-(variant, scenario) method as the earlier wave: two rotated batches, 120 ms warmup, five 75 ms samples, median per cell and average of the two medians. Retain a ring of 256 native Results; input samples are prebuilt and results validated before timing. The collection probe checks complete output or exact failure issue path, cause payload and provenance for every prebuilt input. The older leaf probe checks output equality and issue count. Collection timings use length/size (rather than allocating Object.keys) for consumption. The two nested fixtures differ; do not compare the absolute timings across probes.

## Selected confirmation

### Collection probe

Average of two process medians, ns/op; lower is better.

| Scenario | Base | Selected | Ratio (base/selected) |
|---|---:|---:|---:|
| array | 3693.5 | 3743.5 | 0.99x |
| array-all | 5541 | 5465.5 | 1.01x |
| array-union-all | 6836.5 | 6439.5 | 1.06x |
| tuple | 3212 | 2952.5 | 1.09x |
| spread-all | 7312 | 7008 | 1.04x |
| set | 5976.5 | 5854 | 1.02x |
| set-all | 7636 | 7479.5 | 1.02x |
| map | 11570.5 | 10672 | 1.08x |
| map-all | 17342.5 | 16020.5 | 1.08x |
| record | 18967 | 18310 | 1.04x |
| record-all | 22157.5 | 20721 | 1.07x |
| nested | 5713 | 5348.5 | 1.07x |
| set-big | 29224.5 | 28718 | 1.02x |
| map-big | 59048.5 | 53900.5 | 1.10x |
| mapItems-big | 10107 | 9470.5 | 1.07x |
| map-collision | 3180 | 2897.5 | 1.10x |
| mapKeys-big | 12377.5 | 12517.5 | 0.99x |

### Leaf and construction regression probe

Average of two process medians, ns/op; lower is better.

| Scenario | Base | Selected | Ratio (base/selected) |
|---|---:|---:|---:|
| string | 136 | 133.5 | 1.02x |
| string-failure | 228 | 223.5 | 1.02x |
| text | 487 | 495.5 | 0.98x |
| flat | 4136 | 3925 | 1.05x |
| flat-failure | 4674.5 | 4345 | 1.08x |
| nested | 4913.5 | 4444 | 1.11x |
| nested-failure | 6841.5 | 6155 | 1.11x |
| construct-string | 7115 | 7157.5 | 0.99x |
| construct-flat | 146809.5 | 138457.5 | 1.06x |

These are limited steady-state observations, not statistical equivalence claims, allocation-byte profiles, or public competitor claims. The final evidence suggests about 7–11% gains in useful multi-child/Map/nested cases and no obvious large regression in the probed leaf, construction or Set workloads. Small observed changes must not be treated as guaranteed. Structural JIT remains a separate experiment.

## Bundle cost

The same Vite 8.3.8 ES2022 fixture suite passed. Compared with the preceding wave, gzip is unchanged for inline-one, +160 bytes for string-only and all-core, +165 for validation-three, +161 for nested-structure, and +207 for all-public. This is a measurable fixed-cost tradeoff, not a tree-shaking failure. See collection-bundle-comparison.json for raw/Gzip/Brotli sizes. No numeric gate or parity claim.

## Reproduction

Build the baseline and selected revisions with pnpm build. Copy their packages/stepweave/dist trees into an isolated directory as base and selected. Copy experiments/collection-cell-probe.mjs.txt as cell.mjs and experiments/execution-cell-runner.mjs.txt as run.mjs. Use the idle host:

    SCENARIOS=array,array-all,array-union-all,tuple,spread-all,set,set-all,map,map-all,record,record-all,nested,set-big,map-big,mapItems-big,map-collision,mapKeys-big node run.mjs base selected

For leaf regression, substitute experiments/execution-cell-probe.mjs.txt for cell.mjs and run:

    SCENARIOS=string,string-failure,text,flat,flat-failure,nested,nested-failure,construct-string,construct-flat node run.mjs base selected

Raw JSON records every measured cell and sample. Exploratory variants are described above; only the selected code is retained in Git. Earlier collection probes used the subset of scenarios before the large/collision/transform cases were added and the same read/verify logic.
