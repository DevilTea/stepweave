# length

Expected exact length

Checks `value.length === expected` using native numeric comparison. Requires an already typed value with a numeric `length` property, preserves input identity and refines array length types when possible, and reads the property once. Failure includes the measured snapshot and the exact configured bound type. String length counts UTF-16 code units, array length counts slots (including holes), typed-array length counts elements, and function length is arity. Signed zeros compare equal; NaN never matches and infinities, negative and fractional numbers follow native semantics. No extra bound policy or coercion within the typed contract. Getter exceptions propagate rather than becoming validation failures.


A literal length can narrow an array to a fixed-length type. A dense array established by the array or tuple Step can be materialized as a tuple within the type expansion budget; otherwise narrow to a length intersection without claiming present slots. Unknown, dynamic, invalid or large bounds retain a conservative type as appropriate. A contradictory fixed tuple length produces never. Structural non-array types are preserved. Ordinary transforms, recovery or raw-result handling invalidate dense-output evidence.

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
