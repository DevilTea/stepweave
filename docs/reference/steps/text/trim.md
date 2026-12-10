# trim

Trim surrounding whitespace.

Removes surrounding whitespace from a string.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { trim } from 'stepweave/steps'

const step = trim()
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute('  hi  ')
```

## Factory signature

```ts
(): Step<string, string, never, "sync", unknown, unknown>
```

## Own failures

No declared own failures.
