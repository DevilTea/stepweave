# toString

Convert with native String semantics, or format a number or bigint in a radix.

With no arguments uses native String(value), including null, undefined, symbols and conversion hooks. With radix, requires number or bigint and an integer radix from 2 through 36; invalid configuration throws TypeError. Uses native numeric intrinsics rather than arbitrary instance methods. Native conversion exceptions are conversionFailed.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { toString } from 'stepweave/validation'

const v = createBuilder({ toString })
const pipeline = v.input<number>()
	.toString(16)
const result = pipeline.execute(255)
```

## Factory signature

```ts
<const A extends [] | [radix: number]>(...params: A): DependentStep<AtArgs<Contract, A>, "sync">
```

## Own failures

- `conversionFailed`: Native conversion threw
