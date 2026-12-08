# finite

Finite number

Accepts finite primitive numbers (including fractions, signed zero and subnormal numbers). Rejects NaN and both infinities. Requires an already typed number; compose with `number()` for unknown input. Preserves the original value, input type, and precise failure payload.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { finite, number } from 'stepweave/validation'

const step = finite()
const pipeline = createPipeline({ mode: 'sync', steps: [number(), step] })
const result = pipeline.execute(1.5)
```

## Factory signature

```ts
(): DependentStep<FiniteContract, "sync">
```

## Own failures

- `notFinite`: Expected finite number
