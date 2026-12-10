# trimStart

Trim leading whitespace.

Removes leading ECMAScript whitespace and line terminators only; preserves trailing whitespace and non-whitespace format characters.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { trimStart } from 'stepweave/steps'

const pipeline = createBuilder({ trimStart })
	.input<string>()
	.trimStart()
const result = pipeline.execute('  hi  ')
```

## Factory signature

```ts
(): Step<string, string, never, "sync", unknown, unknown>
```

## Own failures

No declared own failures.
