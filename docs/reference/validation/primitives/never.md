# never

Reject every value

Rejects every successful input with a declared failure, rather than throwing. Earlier failures pass through unchanged. Useful as a child that cannot accept a value: an array of never still accepts an empty array.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { never } from 'stepweave/validation'

const step = never()
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const input = 'anything'
const result = pipeline.execute(input)
```

## Factory signature

```ts
(): Step<unknown, never, Issues<{ readonly code: "neverAccepted"; readonly payload: { value: unknown; }; }>, "sync", unknown, unknown>
```

## Own failures

- `neverAccepted`: No value is accepted
