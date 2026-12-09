# Ordered tuple segments (accepted revision, research evidence)

Amends TC1–TC4 in [tuple-contract.md](tuple-contract.md), based on the missing multi-spread case. The previous single-rest object layout is historical, not a second supported overload.

## TC1 revision: one ordered segment array

```ts
const a = v.tuple([v.literal(1), v.literal(2)])
const b = v.tuple([v.literal(3), v.literal(4)])
v.tuple([{ spread: a, take: 2 }, { spread: b, take: 2 }])
// [1, 2, 3, 4]
v.tuple([{ spread: a, take: 2 }, { spread: v.array(v.boolean()), take: 'rest' }, { spread: b, take: 2 }, v.string()])
// [1, 2, ...boolean[], 3, 4, string]
```

A plain ValidationChild consumes one input coordinate and appends its output as one element (even an array). An explicit spread descriptor consumes a nonnegative safe integer count or the remaining input and appends every element of the child array output. A spread consumes and emits independently: a child may turn a three-element input slice into a one-element tuple. It executes once on a fresh dense slice, including an empty slice. No implicit flattening of ordinary array-valued children.

Allow arbitrarily many fixed-width spreads, zero-width spreads, and at most one 'rest' width, in any order. With multiple unconstrained rest widths, input partitioning is ambiguous without another contract (e.g. backtracking or explicit length metadata); reject the configuration rather than silently guessing. Dynamic output widths are not the same as dynamic input widths: multiple fixed-width segments may produce arbitrary-length arrays; TypeScript widens the middle of a variadic tuple when it cannot represent multiple unbounded output spans exactly. Fixed-length outputs and union alternatives retain tuple precision.

Keep native JavaScript spreading of configuration arrays separate from spreading a Pipeline result. Do not make Pipeline iterable or inspect operation names to infer width. Explicit take is the tested baseline; a convenience syntax or trusted fixed-input metadata would be a separate design decision.

## TC2–TC4 revisions

Keep the three declared shape/length failure codes, traversal policies and no-core-change approach from the earlier proposal. Fixed total width is the sum of regular entries and numeric spread widths. If rest is present, consume input length minus that total. Visit all entries in configuration order according to policy; numeric path projection is relative to original input coordinates, independent of output width. Use 'tuple-spread' provenance for any spread (not 'tuple-rest'); retain child provenance. Definition roles are item:N or spread:N, with N the configuration index. Existing Definition.params captures raw configuration including take; execution snapshots widths and normalized children. As with existing raw params, nested mutable configuration is not guaranteed to be an immutable, portable IR: future JIT/JSON-schema support must address that independently. The prototype does not add a portable Definition representation or resolve this limitation.

Production must validate invalid descriptors, extra keys, width overflow, sparse configurations and non-array outputs at runtime; the probe is not an exhaustive implementation. Multiple rest widths are rejected at configuration, not yet at type level. The candidate remains sync and uses direct Pipeline children.

## TC5 updated evidence

Reproduce on baseline f75496a or this research branch:

```sh
git apply design/experiments/tuple-spread-provenance-probe.patch.txt
cp design/experiments/tuple-spread-probe.ts.txt packages/stepweave/src/tuple-spread-research.unit.test.ts
pnpm test:types
pnpm exec vitest run packages/stepweave/src/tuple-spread-research.unit.test.ts
```

Full TypeScript check and three focused runtime tests passed. Exact type assertions cover multiple fixed spreads, mixed rest, length-changing transformation, union spread, two unbounded output arrays widening to their element union, and 80 spread segments producing a 160-element tuple. Negative type cases cover missing width, non-array spread output and async children. Runtime checks cover two fixed spreads, rest including empty, independent input/output lengths, union, rejection of repeated rest, original-coordinate failure paths, zero width, Definition roles/raw widths, and long configuration. The probe uses a mapped tuple fast path for ordinary configurations and accumulator-based flattening for spread configurations.

No production implementation, full lint/CI, adversarial test suite, or merge. The revised public contract was accepted on 2026-12-09; production implementation is tracked separately from the probe.
