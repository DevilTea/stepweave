# intersection

Validate every independent branch and merge compatible outputs.

Executes each configured synchronous unknown-input validation child on the original input, then merges all successful outputs. Accepts a nonempty dense readonly branch tuple and optional `'fail-fast'` (default) or `'collect-all'` policy. Copies the branch list into Definition with ordered numeric-string child roles. Child failures retain their data paths and gain intersection branch provenance; partial outputs are never merged after a child failure.

Equal outputs under Object.is return the original value without traversing it. Distinct plain objects with equal prototype (Object.prototype or null) are recursively combined, preserving compatible aliases and cycles throughout their reachable plain-object graph, including across more than two branches. All own string and symbol keys participate, including non-enumerable keys. Property values are snapshotted once on their original receiver; output properties are ordinary writable/configurable data properties, enumerable if any source property was enumerable. Inputs are not mutated. Distinct opaque references (arrays, sets, maps, dates, functions, class instances) are not recursively merged; identical opaque references are preserved. No promise of retaining distinct original plain object identities in merged graphs or relationships inside opaque references. Getter/proxy exceptions propagate.

Incompatible values, distinct opaque references, incompatible plain prototypes or graph constraints that identify two distinct nodes from one branch produce a single `conflictingOutputs` failure with the conflicting values, stable reason, and sorted implicated branch indices, at the actual conflicting data path. Merge conflicts are fail-fast even under collect-all.

The inferred success type intersects the outputs of the mandatory branch tuple prefix, preserving each branch's own union; widened dynamic tails contribute no guaranteed constraints. A contradictory type may be never; type-level compatibility does not guarantee that runtime values or graph topology are compatible.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { intersection, number, object, string } from 'stepweave/validation'

const v = createBuilder({ intersection, object, string, number })
const pipeline = v.intersection([
	v.object({ user: v.object({ name: v.string() }) }),
	v.object({ user: v.object({ age: v.number() }) }),
], 'collect-all')
const result = pipeline.execute({ user: { name: 'Ada', age: 25 } })
```

## Factory signature

```ts
<const A extends [branches: Branches$1, policy?: Policy | undefined]>(...params: A): Step<unknown, BranchOutput$1<Extract<(readonly unknown[] & A)[0], Branches$1>, unknown>, Issues<Causes<AtArgs<IntersectionContract, A>>>, "sync", unknown, unknown>
```

## Own failures

- `conflictingOutputs`: Branch outputs cannot be merged without a value, prototype or graph conflict

Child failures depend on the configured child Steps.
