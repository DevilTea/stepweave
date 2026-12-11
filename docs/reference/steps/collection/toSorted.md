# toSorted

Return a sorted copy of an array.

Returns a fresh mutable sorted array using native toSorted when available. Fallback takes a dense indexed copy then uses stable native sort; sparse holes become undefined, custom iterators are ignored. Optional synchronous comparator receives two items and must return a number; invalid results throw TypeError. Default order and numeric NaN comparison follow native behavior. Exceptions propagate; no own failures.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { toSorted } from 'stepweave/steps'

const pipeline = createBuilder({ toSorted })
	.input<readonly number[]>()
	.toSorted((a, b) => a - b)
const result = pipeline.execute([3, 1, 2])
```

## Factory signature

```ts
<I extends Arrays>(compare?: Compare<I> | undefined): Step<Arrays & I, SortOutput<Arrays & I>, never, "sync", unknown, unknown>
```

## Own failures

No declared own failures.
