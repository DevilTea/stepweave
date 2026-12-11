# endsWith

Ends with

Uses native String.endsWith with the configured suffix and optional numeric endPosition (UTF-16 code unit index, exclusive). Preserves exact input, suffix and endPosition types. No case folding, normalization, coercion or implicit additional restriction.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { endsWith } from 'stepweave/validation'

const v = createBuilder({ endsWith })
const pipeline = v.input<string>()
	.endsWith('lo')
const value = 'hello'
const result = pipeline.execute(value)
```

## Factory signature

```ts
<const A extends [suffix: string, endPosition?: number | undefined]>(...params: A): DependentStep<AtArgs<EndsWith, A>, "sync">
```

## Own failures

- `notEndsWith`: Suffix mismatch
