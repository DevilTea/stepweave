# filter

Filter array or Set items by a synchronous predicate.

Filters a typed readonly Array or Set using a synchronous boolean predicate. Type guards narrow the output item type. Callback receives item, index and original receiver. Array traversal uses native filter, skipping holes; Set membership is snapshotted before callbacks. Output is a fresh mutable collection. Nonboolean predicate results throw TypeError; callback exceptions propagate. No implicit await or own failures.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { filter } from 'stepweave/steps'

const pipeline = createBuilder({ filter })
	.input<readonly (string | number)[]>()
	.filter(item => typeof item === 'number')
const result = pipeline.execute([1, 'x', 2])
```

## Factory signature

```ts
<I extends Items, N extends Item<I>>(predicate: Guard<I, N>): Step<Items & I, Mapped<readonly unknown[] & I, N> | Mapped<ReadonlySet<unknown> & I, N>, never, "sync", unknown, unknown>
<I extends Items>(predicate: ItemCallback<I, boolean>): Step<Items & I, Mapped<readonly unknown[] & I, Item<I>> | Mapped<ReadonlySet<unknown> & I, Item<I>>, never, "sync", unknown, unknown>
```

## Own failures

No declared own failures.
