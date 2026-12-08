# isNaN

NaN

Uses Number.isNaN, accepting only NaN. The output type is the current input type; TypeScript has no distinct NaN literal type. Requires an already typed number; compose with `number()` for unknown input. Preserves the original value, input type, and precise failure payload.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { isNaN, number } from 'stepweave/validation'

const step = isNaN()
const pipeline = createPipeline({ mode: 'sync', steps: [number(), step] })
const result = pipeline.execute(Number.NaN)
```

## Factory signature

```ts
(): DependentStep<IsNaNContract, "sync">
```

## Own failures

- `notNaN`: Expected nan
