# toUppercase

Converts a string to uppercase.

Uses JavaScript's locale-independent `String.prototype.toUpperCase()`.
Unicode uppercasing may change string length. Empty strings remain empty.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { toUppercase } from 'stepweave/steps'
import { string } from 'stepweave/validation'

const step = toUppercase()
const pipeline = createPipeline({ mode: 'sync', steps: [string(), step] })
const result = pipeline.execute('hello')
```

## Factory signature

```ts
(): Step<string, string, never, "sync", unknown, unknown>
```

## Own failures

No declared own failures.
