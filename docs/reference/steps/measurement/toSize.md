# toSize

Read the numeric size property.

Reads the input's numeric `size` property exactly once. Retains its static type, including numeric literals and tuple-length refinements. No validation, normalization, mutation or own failures. Native getter exceptions propagate.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { toSize } from 'stepweave/steps'

const pipeline = createBuilder({ toSize })
	.input<{ size: 3 }>()
	.toSize()
const result = pipeline.execute({ size: 3 } as const)
```

## Factory signature

```ts
(): DependentStep<MeasurementContract, "sync">
```

## Own failures

No declared own failures.
