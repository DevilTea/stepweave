# nonNullish

Non-nullish

Rejects null and undefined. Preserves all other values and their input types, including falsy values.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { nonNullish } from 'stepweave/validation'

const step = nonNullish()
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute(0)
```

## Factory signature

```ts
(): DependentStep<NonNullishContract, "sync">
```

## Own failures

- `notNonNullish`: Expected non-nullish
