# multipleOf

Exact multiple of the divisor

Checks exact divisibility, preserving the input type and original value. Requires an already typed number or bigint of the same primitive kind as the divisor. Compose with `number()` or `bigint()` when validating unknown input.

Bigint uses exact integer remainder. Number uses exact mathematical divisibility of the canonical decimal representations (`String(value)` and `String(divisor)`), not the binary floating-point remainder or a tolerance. Thus `0.3` is a multiple of `0.1`, but `0.1 + 0.2` (whose representation is `0.30000000000000004`) is not. This does not restore original source or JSON tokens that were rounded when converted to Number. In particular, unsafe integers may have a canonical decimal representation different from their exact binary value.

Nonfinite input fails. Both signed zeros are valid values and retain their identity. A zero divisor (including `-0` and `0n`) or nonfinite number divisor throws a `TypeError` at factory construction. Negative nonzero divisors are allowed. No coercion, rounding, or implicit approximation is performed.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { multipleOf, number } from 'stepweave/validation'

const v = createBuilder({ multipleOf, number })
const pipeline = v.number()
	.multipleOf(0.1)
const result = pipeline.execute(0.3)
```

## Factory signature

```ts
<const A extends [divisor: number] | [divisor: bigint]>(...params: A & (0 extends 1 & NumericArgsValid<readonly unknown[] & A> ? never : [NumericArgsValid<readonly unknown[] & A>] extends [never] ? never : [NumericArgsValid<readonly unknown[] & A>] extends [true] ? unknown : never)): DependentStep<AtArgs<MultipleOfContract, A>, "sync">
```

## Own failures

- `notMultipleOf`: Expected an exact multiple of the divisor
