# oneOf

One of

Accepts a nonempty list of primitive expectations using Object.is. Narrows the current input to the union of expectations; preserves signed zero, NaN and symbol identity. Candidate order and duplicates are retained; invalid configuration throws TypeError.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { oneOf } from 'stepweave/validation'

const v = createBuilder({ oneOf })
const pipeline = v.oneOf('a', 2)
const result = pipeline.execute('a')
```

## Factory signature

```ts
<const A extends [first: Primitive, ...rest: Primitive[]]>(...params: A): DependentStep<AtArgs<OneOfContract, A>, "sync">
```

## Own failures

- `notOneOf`: Expected one of
