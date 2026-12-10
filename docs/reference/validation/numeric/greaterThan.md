# greaterThan

Value greater than the minimum

Checks `value > minimum` using native comparison. Requires an already typed number or bigint of the same primitive kind as the configured bound. Compose with `number()` or `bigint()` when validating unknown input. The output preserves the input type/value, and failure preserves the exact input and bound types. NaN values or bounds never match, infinities follow native comparison, and signed zeros compare equal. No coercion or additional bound policy is applied to inputs within the typed contract.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { greaterThan, number } from 'stepweave/validation'

const v = createBuilder({ greaterThan, number })
const pipeline = v.number()
	.greaterThan(3)
const result = pipeline.execute(4)
```

## Factory signature

```ts
<const A extends [minimum: number] | [minimum: bigint]>(...params: A & (0 extends 1 & NumericArgsValid<readonly unknown[] & A> ? never : [NumericArgsValid<readonly unknown[] & A>] extends [never] ? never : [NumericArgsValid<readonly unknown[] & A>] extends [true] ? unknown : never)): DependentStep<AtArgs<GreaterThanContract, A>, "sync">
```

## Own failures

- `notGreaterThan`: Expected value greater than the minimum
