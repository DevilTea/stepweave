# has

Has

Delegates to the input's has method with the configured search operand. Supports structurally compatible Set, Map, weak and custom collections, including readonly views. Native Map/Set use SameValueZero, objects compare by identity, and Map checks keys rather than values. The receiver must accept the entire search operand type. Preserves original receiver and search types. Custom method behavior and exceptions are not rewritten.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { has } from 'stepweave/validation'

const v = createBuilder({ has })
const pipeline = v.input<Map<string, number>>()
	.has('id')
const value = new Map([['id', 1]])
const result = pipeline.execute(value)
```

## Factory signature

```ts
<const A extends [expected: unknown]>(...params: A): DependentStep<AtArgs<Has, A>, "sync">
```

## Own failures

- `notHas`: Not present
