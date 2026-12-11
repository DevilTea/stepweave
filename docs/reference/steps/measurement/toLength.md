# toLength

Read the numeric length property.

Reads the input's numeric `length` property exactly once. Retains its static type, including numeric literals and tuple-length refinements. No validation, normalization, mutation or own failures. Native getter exceptions propagate.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { toLength } from 'stepweave/steps'

const pipeline = createBuilder({ toLength })
	.input<readonly [1, 2, 3]>()
	.toLength()
const result = pipeline.execute([1, 2, 3] as const)
```

## Factory signature

```ts
(): DependentStep<MeasurementContract$1, "sync">
```

## Own failures

No declared own failures.
