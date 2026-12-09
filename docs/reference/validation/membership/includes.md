# includes

Includes

Delegates to the input's includes method with the configured search and optional numeric position. String searches for a substring; arrays and typed arrays use SameValueZero for elements (including NaN and signed zero). String negative positions clamp to zero; array negative positions count from the end. Sparse array holes are read as undefined. Preserves original receiver and search types, method receiver binding, and omitted versus explicitly undefined arguments. Custom compatible methods define their own semantics; thrown exceptions propagate.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { includes } from 'stepweave/validation'

const step = includes('lo')
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const value = 'hello'
const result = pipeline.execute(value)
```

## Factory signature

```ts
<const A extends [expected: unknown, position?: number | undefined]>(...params: A): DependentStep<AtArgs<Includes, A>, "sync">
```

## Own failures

- `notIncludes`: Not included
