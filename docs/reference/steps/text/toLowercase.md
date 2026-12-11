# toLowercase

Convert a string to lowercase.

Uses the native locale-independent lowercase conversion. Unicode rules can change the number of code units; the output type is string.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { toLowercase } from 'stepweave/steps'

const pipeline = createBuilder({ toLowercase })
	.input<string>()
	.toLowercase()
const result = pipeline.execute('HELLO 你好')
```

## Factory signature

```ts
(): Step<string, string, never, "sync", unknown, unknown>
```

## Own failures

No declared own failures.
