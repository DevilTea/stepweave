# mapValues

Map values without changing their keys.

Maps values of a typed readonly Map, leaving keys unchanged. Callback receives value, key, index and original receiver. Entries are snapshotted before callbacks. Returns a fresh mutable Map, with no own failures. Callback exceptions propagate; Promise values are not awaited.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { mapValues } from 'stepweave/steps'

const pipeline = createBuilder({ mapValues })
	.input<ReadonlyMap<string, number>>()
	.mapValues(value => value.toFixed(2))
const result = pipeline.execute(new Map([['a', 1]]))
```

## Factory signature

```ts
<I extends Maps, O>(mapper: MapValueCallback<I, O>): Step<Maps & I, MapValueOutput<Maps & I, O>, never, "sync", unknown, unknown>
```

## Own failures

No declared own failures.
