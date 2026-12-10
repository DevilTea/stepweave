# toBoolean

Convert with native Boolean truthiness.

Native Boolean(value) truthiness, not semantic boolean parsing. No own failures. Nonempty strings (including 'false') and objects are truthy.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { toBoolean } from 'stepweave/steps'

const v = createBuilder({ toBoolean })
const pipeline = v.toBoolean()
const result = pipeline.execute('false')
```

## Factory signature

```ts
(): Step<unknown, boolean, never, "sync", unknown, unknown>
```

## Own failures

No declared own failures.
