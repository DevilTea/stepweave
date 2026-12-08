# minLength

Expected length at least the minimum

Checks `value.length >= minimum` using native numeric comparison. Requires an already typed value with a numeric `length` property, preserves that input's exact type and identity, and reads the property once. Failure includes the measured snapshot and the exact configured bound type. String length counts UTF-16 code units, array length counts slots (including holes), typed-array length counts elements, and function length is arity. Signed zeros compare equal; NaN never matches and infinities, negative and fractional numbers follow native semantics. No extra bound policy or coercion within the typed contract. Getter exceptions propagate rather than becoming validation failures.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { minLength } from 'stepweave/validation'

const step = minLength(3)
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const value = 'aaa'
const result = pipeline.execute(value)
```

## Factory signature

```ts
<const A extends [minimum: number]>(...params: A): DependentStep<AtArgs<MinLengthContract, A>, "sync">
```

## Own failures

- `notMinLength`: Expected length at least the minimum
