# maxSize

Expected size at most the maximum

Checks `value.size <= maximum` using native numeric comparison. Requires an already typed value with a numeric `size` property, preserves that input's exact type and identity, and reads the property once. Failure includes the measured snapshot and the exact configured bound type. Set and Map size counts entries; Blob size counts bytes. Plain objects have no implicit size. Signed zeros compare equal; NaN never matches and infinities, negative and fractional numbers follow native semantics. No extra bound policy or coercion within the typed contract. Getter exceptions propagate rather than becoming validation failures.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { maxSize } from 'stepweave/validation'

const v = createBuilder({ maxSize })
const pipeline = v.input<Set<number>>()
	.maxSize(3)
const value = new Set([1, 2])
const result = pipeline.execute(value)
```

## Factory signature

```ts
<const A extends [maximum: number]>(...params: A): DependentStep<AtArgs<MaxSizeContract, A>, "sync">
```

## Own failures

- `notMaxSize`: Expected size at most the maximum
