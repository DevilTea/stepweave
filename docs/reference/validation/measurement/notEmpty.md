# notEmpty

Expected positive measurement

Checks whether the explicitly selected numeric property (`length` or `size`) is strictly positive. The selected property is required on the input; a union of keys requires both capabilities. No heuristic or fallback; reads only the selected property once, preserving input identity and recording the observed number on failure. Negative and NaN measurements fail both emptiness predicates; positive fractions are non-empty. Getter exceptions propagate. Definition parameters retain the selected key.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { notEmpty } from 'stepweave/validation'

const v = createBuilder({ notEmpty })
const pipeline = v.input<Set<number>>()
	.notEmpty('size')
const value = new Set<number>([1])
const result = pipeline.execute(value)
```

## Factory signature

```ts
<const A extends [property: MeasurementKey]>(...params: A): DependentStep<AtArgs<NotEmptyContract, A>, "sync">
```

## Own failures

- `notNonEmpty`: Expected positive measurement
