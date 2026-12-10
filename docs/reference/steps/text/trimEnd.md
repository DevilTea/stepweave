# trimEnd

Trim trailing whitespace.

Removes trailing ECMAScript whitespace and line terminators only; preserves leading whitespace and non-whitespace format characters.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { trimEnd } from 'stepweave/steps'

const pipeline = createBuilder({ trimEnd })
	.input<string>()
	.trimEnd()
const result = pipeline.execute('  hi  ')
```

## Factory signature

```ts
(): Step<string, string, never, "sync", unknown, unknown>
```

## Own failures

No declared own failures.
