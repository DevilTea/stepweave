# Intersection of independent branch outputs (IT1–IT3 accepted 2026-12-11)

Reference: Valchecker 38a7163 intersection, including its graph compatibility
and merge implementation. The two major differences from sequential Pipeline
composition are that each child receives the original input, and each child
can independently transform that input.

## Accepted contract

```ts
const profile = v.intersection([
	v.object({ user: v.object({ name: v.string() }) }),
	v.object({ user: v.object({ age: v.number() }) }),
], 'collect-all')
// Output: { user: { name: string } } & { user: { age: number } }
```

- IT1: intersection(branches, policy?) follows union's nonempty readonly
  tuple of owned synchronous unknown-input validation children and object’s
  optional fail-fast/collect-all Policy. Snapshot children in configured order
  with numeric-string Definition roles. Run each child against the original
  value. Preserve child paths and prepend intersection branch provenance.
  Fail-fast stops on the first child failure; collect-all accumulates child
  failures in branch order. Merge only when every child succeeded, reporting
  the first deterministic conflict even under collect-all (a failed graph
  equation provides no compatible output to continue merging). No callback,
  automatic async promotion, or Core API change.
- IT2: combine successful outputs with Object.is identity/equality for
  atomic values; distinct non-plain objects (including arrays, Date, Set,
  Map, functions and class instances) are not structurally merged. Distinct
  plain objects with equal prototype (Object.prototype or null) merge
  recursively, with no last-writer wins. Include all own string/symbol keys,
  including non-enumerable keys. Snapshot each source property's value once
  on its original receiver; materialize ordinary data properties safely
  (including __proto__), retaining enumerability when either source is
  enumerable. Do not mutate sources. Use n-way graph constraints rather than
  successive pair merges, preserving plain-object cycles and aliases, and
  reject incompatible alias/cycle topology (distinct nodes from one branch
  cannot be forced into the same node). If all roots are Object.is equal,
  return that original value without traversal; otherwise freshly materialize
  the reachable plain-object graph. No guarantee to preserve original plain
  node identity or relationships through opaque non-plain references.
  Declare conflictingOutputs with exact data path (not a synthetic branch
  path), conflicting values and stable reason (differentValues,
  differentReferences, incompatiblePrototype, incompatibleGraph) and implicated
  branch indices. Graph conflicts can involve more than two branches, so do
  not force attribution to a guessed pair. Actual diagnostic attribution,
  iterative traversal, deterministic ordering and adversarial graph tests
  remain production implementation work. Normal getter/proxy exceptions
  propagate under the existing validation convention.
- IT3: fold branch output types in tuple order, treating each branch's output
  as a unit. Preserve the intersection of a union branch and other branches;
  do not distribute each union member into a separate required branch. For a
  widened dynamic tail infer only the mandatory known prefix (a possible
  rest member is not guaranteed to execute). Return never for statically
  contradictory branches. Child failure types remain conservative. No
  automatic structural flattening or unchecked generic result annotation.

## Evidence

The legacy type formula converts the union of branch output types into an
intersection. For branches A|B and C it computes A & B & C, which becomes
never for discriminated A and B even though a successful A & C is possible.
A tail-recursive accumulator over the branch tuple preserves (A|B) & C.

The source type probe in experiments/intersection-types.ts.txt compiled with
TS 6.0.3, strict, exactOptionalPropertyTypes and noUncheckedIndexedAccess.
It verifies a branch containing union, a dynamically selected branch, a union
of branch tuples, a widened tail, single branch, incompatible discriminants,
incompatible primitives and 200 object branches. With source imports and
extendedDiagnostics, the entire probe took 4.61s check time and 1,667,712
instantiations (not a packed-consumer baseline). Re-run by copying the file
to packages/stepweave/test/consumers/.intersection-probe.mts and using
pnpm exec tsc --ignoreConfig --strict --exactOptionalPropertyTypes
--noUncheckedIndexedAccess --types node --target es2022 --module esnext
--moduleResolution bundler --skipLibCheck --noEmit --extendedDiagnostics
on that file, then removing it.

A direct execution of the legacy mergeOutputGraphs (transpiled from the
checkout with TypeScript, no changes to its code) showed:

- Merging a non-enumerable own required field with an unrelated object
  succeeded but lost the field; an incompatible visible value also succeeded.
- Merging [{x: shared}, {x: partner}, {later: shared}] pairwise succeeded
  but final x !== later, losing a relationship in the source graph.

The standalone n-way graph experiment runs using
`node --input-type=module < design/experiments/intersection-graph.mjs.txt`.
It passed assertions for nested merges, three-branch shared aliases,
compatible cycles, contradictory alias topology, hidden own fields and
hidden conflicts, equal/distinct arrays, signed zero and NaN, getter reads,
symbol and safe __proto__ keys. The prototype is not production code: it uses
recursive traversals, simple graph diagnostics, and has not been stress-tested
or integrated into a Step contract. Its purpose is to validate feasibility and
avoid porting the legacy pairwise merge's structural inaccuracies.

Do not treat equivalent array contents as proof of a compatible array or
merge array positions: tuple and array validation already have independent
contracts. Graph merging is also not TypeScript object spread (which is
right-biased), nor a JSON Schema allOf implementation (which describes
validation rather than arbitrary transformations).

## Production integration

IT1–IT3 are implemented as a sync validation factory, with private iterative graph merge, linked conflict paths, path compression and released merged-group storage. Branch memberships are collected before solving constraints; the first direct atomic collision identifies its field origins, while a graph or plain-prototype conflict identifies the involved membership sets. Root mismatch is detected before observing fields; child failures never trigger merging. The implementation preserves separate union and intersection provenance variants. Tests include 12,000 nested levels, seeded overlapping field projections and generated cyclic graph topologies, packed consumer contracts and 200 branch public type inference.
