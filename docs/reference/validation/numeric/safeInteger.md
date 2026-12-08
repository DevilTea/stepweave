# safeInteger

Safe integer

Uses Number.isSafeInteger, accepting integral numbers from Number.MIN_SAFE_INTEGER through Number.MAX_SAFE_INTEGER inclusively. Rejects fractional, unsafe, and nonfinite numbers. Requires an already typed number; compose with `number()` for unknown input. Preserves the original value, input type, and precise failure payload.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { number, safeInteger } from 'stepweave/validation'

const step = safeInteger()
const pipeline = createPipeline({ mode: 'sync', steps: [number(), step] })
const result = pipeline.execute(4)
```

## Factory signature

```ts
(): DependentStep<SafeIntegerContract, "sync">
```

## Own failures

- `notSafeInteger`: Expected safe integer
