# nonNull

Non-null

Rejects only null. Preserves undefined, falsy values, object identity and the current input type minus null.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { nonNull } from 'stepweave/validation'

const step = nonNull()
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute(undefined)
```

## Factory signature

```ts
(): DependentStep<NonNullContract, "sync">
```

## Own failures

- `notNonNull`: Expected non-null
