# nonNull

Non-null

Rejects only null. Preserves undefined, falsy values, object identity and the current input type minus null.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { nonNull } from 'stepweave/validation'

const v = createBuilder({ nonNull })
const pipeline = v.nonNull()
const result = pipeline.execute(undefined)
```

## Factory signature

```ts
(): DependentStep<NonNullContract, "sync">
```

## Own failures

- `notNonNull`: Expected non-null
