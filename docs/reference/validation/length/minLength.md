# minLength

Min

Accepts a value whose length is at least the configured minimum; preserves its input type.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { minLength } from 'stepweave/validation'

const step = minLength(3)
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute('abc')
```

## Factory signature

```ts
(minimum: number): DependentStep<Min, "sync">
```

## Own failures

- `tooShort`: Too short
