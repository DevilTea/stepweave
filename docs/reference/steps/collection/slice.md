# slice

Slice a string or array without mutating it.

Accepts string and readonly array receivers, with zero, one or two optional numeric bounds. Uses native slice semantics, including negative indices, fractions, infinities, NaN and omitted bounds. Sparse array holes remain holes; arrays are not mutated and return fresh arrays according to the native contract. Outputs string or the element-type array, distributing receiver unions; no precise substring or tuple inference beyond native declarations. Invalid nonnumeric or excess configuration arguments throw TypeError. No own failures; native method exceptions propagate. No custom overloaded receiver support.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { slice } from 'stepweave/steps'

const pipeline = createBuilder({ slice })
	.input<readonly number[]>()
	.slice(1, -1)
const result = pipeline.execute([1, 2, 3, 4])
```

## Factory signature

```ts
(start?: number | undefined, end?: number | undefined): DependentStep<SliceContract, "sync">
```

## Own failures

No declared own failures.
