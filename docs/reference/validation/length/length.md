# length

Expected exact length

Checks `value.length === expected` using native numeric comparison. Requires an already typed value with a numeric `length` property, preserves that input's exact type and identity, and reads the property once. Failure includes the measured snapshot and the exact configured bound type. String length counts UTF-16 code units, array length counts slots (including holes), typed-array length counts elements, and function length is arity. Signed zeros compare equal; NaN never matches and infinities, negative and fractional numbers follow native semantics. No extra bound policy or coercion within the typed contract. Getter exceptions propagate rather than becoming validation failures.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { length } from 'stepweave/validation'

const step = length(3)
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const value = 'aaa'
const result = pipeline.execute(value)
```

## Factory signature

```ts
<const A extends [expected: number]>(...params: A): DependentStep<AtArgs<LengthContract, A>, "sync">
```

## Own failures

- `notLength`: Expected exact length
