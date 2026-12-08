# literal

Expected literal

Compares a value with the configured literal using Object.is.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { literal } from 'stepweave/validation'

const step = literal('a')
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute('a')
```

## Factory signature

```ts
<const A extends [expected: Literal]>(...params: A): Step<unknown, (readonly unknown[] & A)[0], Issues<{ readonly code: "notLiteral"; readonly payload: { value: unknown; expected: (readonly unknown[] & A)[0]; }; }>, "sync">
```

## Own failures

- `notLiteral`: Value does not match the expected literal
