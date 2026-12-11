# cuid2

Cuid2 bounded identifier text

Lowercase ASCII letter followed by lowercase alphanumeric characters, total length 2–32. This bounded format profile is not a guarantee of generator origin or all possible generator settings. Preserves the original string and its input type. Compose string() at an unknown-input boundary.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { cuid2, string } from 'stepweave/validation'

const pipeline = createBuilder({ cuid2, string })
	.string()
	.cuid2()
const result = pipeline.execute('a0')
```

## Factory signature

```ts
(): DependentStep<Cuid2Contract, "sync">
```

## Own failures

- `notCuid2`: Expected cuid2 bounded identifier text
