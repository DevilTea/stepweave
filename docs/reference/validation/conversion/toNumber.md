# toNumber

Convert with native Number semantics.

Native Number(value). Invalid numeric strings return NaN, blank strings and null convert to zero, large bigint values can round. Native exceptions become conversionFailed with original value and caught error. No finite, safe-integer or parsing guarantee.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { toNumber } from 'stepweave/validation'

const v = createBuilder({ toNumber })
const pipeline = v.toNumber()
const result = pipeline.execute(null)
```

## Factory signature

```ts
(): DependentStep<Contract$2, "sync">
```

## Own failures

- `conversionFailed`: Native conversion threw
