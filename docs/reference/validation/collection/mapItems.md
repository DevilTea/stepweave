# mapItems

Map array or Set items, rejecting transformed Set collisions by default.

Maps Array or Set items with callback (item, index, original receiver). Native Array.map preserves holes; Set membership is snapshotted. Output is a fresh mutable collection. Set collisions use SameValueZero and report duplicateTransformedItem at the conflicting source index; definitely Set receivers may opt into onDuplicate: dedupe, retaining first occurrence. Configuration is snapshotted and callback reference is retained. Array receivers cannot use Set options. Callback exceptions propagate; Promise values are not awaited.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { mapItems } from 'stepweave/validation'

const pipeline = createBuilder({ mapItems })
	.input<ReadonlySet<string>>()
	.mapItems(item => item.toLowerCase(), { onDuplicate: 'dedupe' })
const result = pipeline.execute(new Set(['A', 'a']))
```

## Factory signature

```ts
<I extends Items, O, const A extends [options?: Option<I> | undefined] = [options?: Option<I> | undefined]>(mapper: ItemCallback<I, O>, ...options: A): Step<Items & I, Mapped<readonly unknown[] & I, O> | Mapped<ReadonlySet<unknown> & I, O>, keyof MapFailures$1<Items & I, O, Dup & Duplicate<A>> extends never ? never : Issues<Own<MapFailures$1<Items & I, O, Dup & Duplicate<A>>>>, "sync", unknown, unknown>
```

## Own failures

- `duplicateTransformedItem`: Duplicate mapped item
