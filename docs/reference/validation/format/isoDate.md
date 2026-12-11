# isoDate

Calendar date text

Four-digit proleptic Gregorian calendar date YYYY-MM-DD (0000–9999), including leap-year and month-length checks. No timezone conversion, expanded-year, ordinal or week-date support. Preserves the original string and its input type. Compose string() at an unknown-input boundary.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { isoDate, string } from 'stepweave/validation'

const pipeline = createBuilder({ isoDate, string })
	.string()
	.isoDate()
const result = pipeline.execute('2024-02-29')
```

## Factory signature

```ts
(): DependentStep<IsoDateContract, "sync">
```

## Own failures

- `notIsoDate`: Expected calendar date text
