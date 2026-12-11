# isoDateTime

Calendar date-time text

Combines isoDate and isoTime with uppercase T, optional uppercase Z or signed HH:MM offset (00–23 hour, 00–59 minute). Local date-time is valid. No instant conversion or comprehensive ISO 8601/RFC 3339 conformance. Preserves the original string and its input type. Compose string() at an unknown-input boundary.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { isoDateTime, string } from 'stepweave/validation'

const pipeline = createBuilder({ isoDateTime, string })
	.string()
	.isoDateTime()
const result = pipeline.execute('0000-02-29T24:00:00,00+23:59')
```

## Factory signature

```ts
(): DependentStep<IsoDateTimeContract, "sync">
```

## Own failures

- `notIsoDateTime`: Expected calendar date-time text
