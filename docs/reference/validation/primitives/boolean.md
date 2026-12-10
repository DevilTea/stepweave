# boolean

Boolean

Accepts only primitive true and false. Does not apply truthiness, coerce strings or numbers, or accept boxed booleans.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { boolean } from 'stepweave/validation'

const step = boolean()
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const input = false
const result = pipeline.execute(input)
```

## Factory signature

```ts
(): Step<unknown, boolean, Issues<{ readonly code: "notBoolean"; readonly payload: { value: unknown; }; }>, "sync", unknown, unknown>
```

## Own failures

- `notBoolean`: Expected boolean
