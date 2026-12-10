# literal

Expected literal

Compares a primitive value with the configured literal using Object.is. Narrows the current input to its intersection with the expected type, preserving the original value (including signed zero, NaN, and symbol identity). Explicit undefined is valid; missing arguments, extra arguments or nonprimitive expectations throw TypeError.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { literal } from 'stepweave/validation'

const v = createBuilder({ literal })
const pipeline = v.literal('a')
const result = pipeline.execute('a')
```

## Factory signature

```ts
<const A extends [expected: Primitive]>(...params: A): DependentStep<AtArgs<LiteralContract, A>, "sync">
```

## Own failures

- `notLiteral`: Value does not match the expected literal
