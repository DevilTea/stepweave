# empty

Expected zero measurement

Checks whether the explicitly selected numeric property (`length` or `size`) is zero. The selected property is required on the input; a union of keys requires both capabilities. No heuristic or fallback; reads only the selected property once, preserving input identity and recording the observed number on failure. Negative and NaN measurements fail both emptiness predicates; positive fractions are non-empty. Getter exceptions propagate. Definition parameters retain the selected key.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { empty } from 'stepweave/validation'

const step = empty('size')
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const value = new Set<number>()
const result = pipeline.execute(value)
```

## Factory signature

```ts
<const A extends [property: MeasurementKey]>(...params: A): DependentStep<AtArgs<EmptyContract, A>, "sync">
```

## Own failures

- `notEmpty`: Expected zero measurement
