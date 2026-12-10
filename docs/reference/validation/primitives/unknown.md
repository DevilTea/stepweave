# unknown

Accept any value

Accepts every input and preserves its original value/reference. Output remains unknown, with no declared failure. Useful as an unrestricted child Step in a composed schema.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { unknown } from 'stepweave/validation'

const step = unknown()
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const input = { arbitrary: 42 }
const result = pipeline.execute(input)
```

## Factory signature

```ts
(): Step<unknown, unknown, never, "sync", unknown, unknown>
```

## Own failures

No declared own failures.
