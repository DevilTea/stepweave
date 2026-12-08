# size

Expected exact size

Checks `value.size === expected` using native numeric comparison. Requires an already typed value with a numeric `size` property, preserves that input's exact type and identity, and reads the property once. Failure includes the measured snapshot and the exact configured bound type. Set and Map size counts entries; Blob size counts bytes. Plain objects have no implicit size. Signed zeros compare equal; NaN never matches and infinities, negative and fractional numbers follow native semantics. No extra bound policy or coercion within the typed contract. Getter exceptions propagate rather than becoming validation failures.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { size } from 'stepweave/validation'

const step = size(3)
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const value = new Set([1, 2, 3])
const result = pipeline.execute(value)
```

## Factory signature

```ts
<const A extends [expected: number]>(...params: A): DependentStep<AtArgs<SizeContract, A>, "sync">
```

## Own failures

- `notSize`: Expected exact size
