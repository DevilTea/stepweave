# atMost

Value at most the maximum

Checks `value <= maximum` using native comparison. Requires an already typed number or bigint of the same primitive kind as the configured bound. Compose with `number()` or `bigint()` when validating unknown input. The output preserves the input type/value, and failure preserves the exact input and bound types. NaN values or bounds never match, infinities follow native comparison, and signed zeros compare equal. No coercion or additional bound policy is applied to inputs within the typed contract.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { atMost, number } from 'stepweave/validation'

const step = atMost(3)
const pipeline = createPipeline({ mode: 'sync', steps: [number(), step] })
const result = pipeline.execute(2)
```

## Factory signature

```ts
<const N extends Numeric>(maximum: N & SingleNumericKind<N>): DependentStep<Bound<AtMostContract, { N: N; }>, "sync">
```

## Own failures

- `notAtMost`: Expected value at most the maximum
