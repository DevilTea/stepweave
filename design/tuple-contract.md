# Tuple contract research (candidate, not accepted)
> Historical candidate: TC1–TC4 have a proposed revision in [tuple-spread-contract.md](tuple-spread-contract.md). The revised candidate was accepted on 2026-12-09; this historical candidate was superseded.

Baseline: Stepweave main `f75496a`; Valchecker `38a71630495b4a0f23bcc04d501810cfcd9e7b6c`, `packages/internal/src/steps/tuple/{tuple.ts,tuple.types.test.ts,tuple.test.ts}`. Stepweave BR1–BR12 and PC1–PC3 are accepted. The following TC1–TC5 are proposals only.

## TC1: fixed tuple plus explicit rest layout

Public candidates:

```ts
v.tuple([v.string(), v.number()])
// [string, number]

v.tuple({ prefix: [v.string()], rest: v.array(v.boolean()), suffix: [v.number()] })
// [string, ...boolean[], number]

v.tuple({ rest: v.tuple([v.literal('x'), v.number()]) })
// ['x', number]
```

The fixed-form argument is a readonly array of configured validation children (including an empty tuple); infer a mutable tuple output from literal input and an appropriately widened array from dynamically sized configuration. The rest form is an object with required rest and optional readonly prefix/suffix child arrays. A single rest segment may be leading, middle, trailing, or the whole tuple. Rest is a configured sync ValidationChild accepting unknown and returning a readonly array (or tuple), not an individual item schema. Use the existing unknown-input child boundary; a typed-input-only Pipeline is not accepted by this candidate. Supply positional policy as the second argument. No callback, sentinel, new rest factory, implicit async, or optional tuple slot syntax.

Valchecker's sentinel format supports the same rest segment semantics but requires parsing marker positions, rejecting repeated/trailing markers, and recursively computing the split at type level. A per-item rest scheme is simpler for homogeneous arrays but cannot validate or transform an entire segment, express fixed spreads, or return tuple unions. Explicit layout avoids sentinel parsing and retains the more general capability.

A const generic plus mapped tuple and variadic spread infers fixed, variadic, fixed spread, union spread, length-changing transformations and typed optional layout fields. The last case needs an empty alternative when the field is optional in its static type; simply checking for a required prefix/suffix is unsound. The prototype uses the established Generic + Fluent override pattern and no Core changes. Rest output is flattened once; a transformation may change segment length. A success with a non-array rest output (JS or an unsafe type assertion) throws a contract TypeError rather than generating a validation failure.

## TC2: runtime and declared failures

- First require Array.isArray; otherwise notArray { value: unknown }.
- Fixed layout requires exact input length: notLength { value: unknown[], expected: number, length: number }.
- Rest layout requires input length >= prefix count + suffix count: notMinLength { value: unknown[], minimum: number, length: number }. The rest child can enforce stronger length constraints.
- The factory declares all three codes up front. The configured result conservatively retains both length causes, even when one is impossible for that layout, plus the exact union of child causes. No new code specialization mechanism.
- Visit prefix, rest, suffix in that order; position indices and rest slice bounds use the initial input length, even if a child mutates the input. The rest child receives a fresh dense segment, including undefined for absent slots, and runs exactly once even on an empty region. Fixed positions use ordinary indexed reads like array. Build a fresh dense output, never mutate the input.
- Default fail-fast; collect-all traverses every failed/successful child in order. Inner policies remain independent (outer collect-all does not force a rest array to collect all). Shape-level failures stop before running any child.

## TC3: failure projection and provenance

Prefix/suffix issues prepend the original slot index. Rest issues with a numeric first path segment are offset by the prefix length; rest-level empty paths and non-index paths stay unchanged. Arbitrary transformation can alter the meaning of a child's own path: this is positional projection, not general tracing of original data through transformation.

Extend validation Issue.provenance (currently union-only) with a discriminated frame `{ kind: 'tuple-rest', startIndex: number, endIndexExclusive: number }`. Prepend this frame for all rest issues. Bounds describe the input slice relative to the immediate tuple; nested frames retain their own coordinate systems. Keep inner provenance and outer-to-inner order, including union branches. Root failures of an empty rest have path [] but an unambiguous empty region. Standard Schema continues to expose only path and formatted message. This is a validation-adapter change, not a Core change; consumers inspecting provenance must discriminate kind. The prototype temporarily applied this change.

## TC4: reuse and Definition

Reuse visitIndexed across the number of configured execution slots (prefix count + optional single rest + suffix count), rather than writing independent traversal/aggregation loops. Existing normalizeValidationChild plus flattenIssues/prependPath cover the ordinary cases. A small domain-specific rest issue projection is needed, not a public iterator or generic JIT. Definition children in logical order: prefix:0, prefix:1, ..., rest, suffix:0, ...; a fixed tuple uses prefix:N. These are role strings, not data paths. Snapshot child references during configuration. Existing raw params semantics remain unchanged.

Reject sparse config arrays, missing rest, invalid segment config and extra layout fields at configuration. The const-generic shape permits extra keys structurally at compile time; exact-key gates attempted with conditional intersections did not assign directly to the existing authoring Factory signature. This is not proof that every exact-key approach is impossible. Recommend runtime rejection rather than a new authoring abstraction or unsafe assertion solely for excess-property checking.

## TC5: evidence and scope

Prototype source: [tuple-probe.ts.txt](experiments/tuple-probe.ts.txt); temporary validation Issue extension: [tuple-provenance-probe.patch.txt](experiments/tuple-provenance-probe.patch.txt). Reproduce in a disposable clean tree at the baseline:

```sh
git apply design/experiments/tuple-provenance-probe.patch.txt
cp design/experiments/tuple-probe.ts.txt packages/stepweave/src/tuple-research.unit.test.ts
pnpm exec eslint packages/stepweave/src/tuple-research.unit.test.ts
pnpm test:types
pnpm exec vitest run packages/stepweave/src/tuple-research.unit.test.ts
```

Verified with local TypeScript 6 and Vitest: lint, full source typecheck, three focused runtime tests. Typechecks assert fixed/variadic/spread/union/optional results, exact fluent/direct equivalence and reject misplaced schema types, async, missing rest, sentinel and narrow-input children. Runtime examples verify ordered fail-fast/collect-all, rest rebasing and provenance with union branches, empty tuple, length boundaries, fresh output with length-changing rest, configuration snapshot, invalid rest result (exception), and original suffix index after mutation.

Not production code: no barrel, docs catalog, packed runtime contract or CI change; no new public API accepted. The production implementation, dependent-rest input specialization, further adversarial tests and package CI remain separate work. Set/map/record collision and key-domain research follows.
