# toBigint

Convert with native BigInt semantics.

Native BigInt(value). Accepts integer numbers, booleans and native integer strings including blanks; precision already lost in a number cannot be restored. Native exceptions become conversionFailed with original value and caught error.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { toBigint } from 'stepweave/validation'

const v = createBuilder({ toBigint })
const pipeline = v.toBigint()
const result = pipeline.execute('42')
```

## Factory signature

```ts
(): DependentStep<Contract$3, "sync">
```

## Own failures

- `conversionFailed`: Native conversion threw
