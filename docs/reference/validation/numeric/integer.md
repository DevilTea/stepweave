# integer

Integer number

Uses Number.isInteger, including large integral represented numbers outside the safe integer range. Rejects fractional numbers, NaN and infinities. Requires an already typed number; compose with `number()` for unknown input. Preserves the original value, input type, and precise failure payload.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { integer, number } from 'stepweave/validation'

const step = integer()
const pipeline = createPipeline({ mode: 'sync', steps: [number(), step] })
const result = pipeline.execute(4)
```

## Factory signature

```ts
(): DependentStep<IntegerContract, "sync">
```

## Own failures

- `notInteger`: Expected integer number
