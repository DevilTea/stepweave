# atLeast

Value at least the minimum

Checks `value >= minimum` using native comparison. Requires an already typed number or bigint of the same primitive kind as the configured bound. Compose with `number()` or `bigint()` when validating unknown input. The output preserves the input type/value, and failure preserves the exact input and bound types. NaN values or bounds never match, infinities follow native comparison, and signed zeros compare equal. No coercion or additional bound policy is applied to inputs within the typed contract.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { atLeast, number } from 'stepweave/validation'

const v = createBuilder({ atLeast, number })
const pipeline = v.number()
	.atLeast(3)
const result = pipeline.execute(4)
```

## Factory signature

```ts
<const N extends Numeric>(minimum: N & SingleNumericKind<N>): DependentStep<Bound<AtLeastContract, { N: N; }>, "sync">
```

## Own failures

- `notAtLeast`: Expected value at least the minimum
