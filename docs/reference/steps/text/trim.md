# trim

Trim surrounding whitespace.

Removes surrounding whitespace from a string.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { trim } from 'stepweave/steps'

const v = createBuilder({ trim })
const pipeline = v.input<string>()
	.trim()
const result = pipeline.execute('  hi  ')
```

## Factory signature

```ts
(): Step<string, string, never, "sync", unknown, unknown>
```

## Own failures

No declared own failures.
