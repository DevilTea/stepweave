# toArray

Collect a finite synchronous iterable into an array.

Consumes a finite synchronous iterable using native spread and returns a fresh mutable array of its yielded elements. Supports Array, Map (entry tuples), Set, strings (Unicode iterator elements) and generators. Preserves each receiver union's inferred element-array type. Generators are consumed; infinite iterables are unsupported. Sparse array holes become undefined values at runtime, with native TypeScript iterable declaration semantics rather than validation of holes. The operation does not mutate the source itself. No own failures; iterator exceptions propagate.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { toArray } from 'stepweave/steps'

const pipeline = createBuilder({ toArray })
	.input<ReadonlySet<string>>()
	.toArray()
const result = pipeline.execute(new Set(['b', 'a']))
```

## Factory signature

```ts
(): DependentStep<ArrayContract, "sync">
```

## Own failures

No declared own failures.
