# toDate

Construct a Date with native semantics.

Native new Date(value) for string or number (epoch milliseconds). Invalid Date is a successful native conversion; compose date() for validity. Host-dependent string parsing, calendar normalization, timezone rules and TimeClip apply.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { toDate } from 'stepweave/steps'

const v = createBuilder({ toDate })
const pipeline = v.input<string>()
	.toDate()
const result = pipeline.execute('2024-01-01T00:00:00Z')
```

## Factory signature

```ts
(): Step<string | number, Date, never, "sync", unknown, unknown>
```

## Own failures

No declared own failures.
