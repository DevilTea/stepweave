# endsWith

Ends with

Uses native String.endsWith with the configured suffix and optional numeric endPosition (UTF-16 code unit index, exclusive). Preserves exact input, suffix and endPosition types. No case folding, normalization, coercion or implicit additional restriction.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { endsWith } from 'stepweave/validation'

const step = endsWith('lo')
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const value = 'hello'
const result = pipeline.execute(value)
```

## Factory signature

```ts
<const A extends [suffix: string, endPosition?: number | undefined]>(...params: A): DependentStep<AtArgs<EndsWith, A>, "sync">
```

## Own failures

- `notEndsWith`: Suffix mismatch
