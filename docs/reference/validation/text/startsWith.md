# startsWith

Starts with

Uses native String.startsWith with the configured prefix and optional numeric position (UTF-16 code unit index). Preserves exact input, prefix and position types. No case folding, normalization, coercion or implicit additional restriction.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { startsWith } from 'stepweave/validation'

const v = createBuilder({ startsWith })
const pipeline = v.input<string>()
	.startsWith('he')
const value = 'hello'
const result = pipeline.execute(value)
```

## Factory signature

```ts
<const A extends [prefix: string, position?: number | undefined]>(...params: A): DependentStep<AtArgs<StartsWith, A>, "sync">
```

## Own failures

- `notStartsWith`: Prefix mismatch
