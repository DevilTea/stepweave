# mapKeys

Map keys without overwriting transformed collisions.

Maps keys of a typed readonly Map, leaving values unchanged. Callback receives key, value, index and original receiver. Entries are snapshotted before callbacks. SameValueZero collisions report duplicateTransformedKey at the conflicting source index and key path; no overwrite or dedupe option. Returns a fresh mutable Map. Callback exceptions propagate and Promise values are not awaited.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { mapKeys } from 'stepweave/validation'

const pipeline = createBuilder({ mapKeys })
	.input<ReadonlyMap<string, number>>()
	.mapKeys(key => key.toUpperCase())
const result = pipeline.execute(new Map([['a', 1]]))
```

## Factory signature

```ts
<I extends Maps, O>(mapper: MapKeyCallback<I, O>): Step<Maps & I, MapKeyOutput<Maps & I, O>, Issues<{ readonly code: "duplicateTransformedKey"; readonly payload: { value: Maps & I; firstKey: MK<Maps & I>; key: MK<Maps & I>; transformedKey: O; firstIndex: number; index: number; }; }>, "sync", unknown, unknown>
```

## Own failures

- `duplicateTransformedKey`: Duplicate key
