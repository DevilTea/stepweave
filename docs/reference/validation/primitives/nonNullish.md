# nonNullish

Non-nullish

Rejects null and undefined. Preserves all other values and their input types, including falsy values.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { nonNullish } from 'stepweave/validation'

const v = createBuilder({ nonNullish })
const pipeline = v.nonNullish()
const result = pipeline.execute(0)
```

## Factory signature

```ts
(): DependentStep<NonNullishContract, "sync">
```

## Own failures

- `notNonNullish`: Expected non-nullish
