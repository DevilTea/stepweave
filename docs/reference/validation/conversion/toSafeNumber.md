# toSafeNumber

Convert a bigint within the safe integer range to number.

Checks original bigint against the inclusive safe integer bounds. Failure retains value, minimum and maximum as bigint; no precision has been discarded before checking range.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { toSafeNumber } from 'stepweave/validation'

const v = createBuilder({ toSafeNumber })
const pipeline = v.input<bigint>()
	.toSafeNumber()
const result = pipeline.execute(42n)
```

## Factory signature

```ts
(): DependentStep<Contract$1, "sync">
```

## Own failures

- `outOfSafeIntegerRange`: Bigint is outside the safe integer range
