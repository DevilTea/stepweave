# minSize

Expected size at least the minimum

Checks `value.size >= minimum` using native numeric comparison. Requires an already typed value with a numeric `size` property, preserves that input's exact type and identity, and reads the property once. Failure includes the measured snapshot and the exact configured bound type. Set and Map size counts entries; Blob size counts bytes. Plain objects have no implicit size. Signed zeros compare equal; NaN never matches and infinities, negative and fractional numbers follow native semantics. No extra bound policy or coercion within the typed contract. Getter exceptions propagate rather than becoming validation failures.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { minSize } from 'stepweave/validation'

const step = minSize(3)
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const value = new Set([1, 2, 3])
const result = pipeline.execute(value)
```

## Factory signature

```ts
<const A extends [minimum: number]>(...params: A): DependentStep<AtArgs<MinSizeContract, A>, "sync">
```

## Own failures

- `notMinSize`: Expected size at least the minimum
