# toEntries

Collect native collection entries into an array.

Accepts typed readonly Array, Map and Set receivers and consumes their native `entries()` iterator into a fresh mutable array. Preserves native iterator order and result types (including unions of receiver types); the operation does not mutate the source itself. Array iterators visit sparse indices and yield undefined for missing values where applicable, following native TypeScript collection declarations rather than validating holes. No generic object-projection fallback. No own failures; iterator and getter exceptions propagate.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { toEntries } from 'stepweave/steps'

const pipeline = createBuilder({ toEntries })
	.input<ReadonlyMap<string, number>>()
	.toEntries()
const result = pipeline.execute(new Map([['b', 2], ['a', 1]]))
```

## Factory signature

```ts
(): DependentStep<ProjectionContract$2, "sync">
```

## Own failures

No declared own failures.
