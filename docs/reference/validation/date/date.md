# date

Validate a genuine and valid Date.

Checks a native Date internal slot and rejects Invalid Date. Preserves the original Date object; does not parse strings or numbers, clone, freeze, or promise future validity of a mutable Date.

Accepts genuine cross-realm Dates and subclasses. Objects that merely inherit Date.prototype, proxies wrapping Dates and structural lookalikes are rejected. Uses native getTime rather than an overridden instance method. Native branding alone does not guarantee a modified prototype still exposes every usual Date method.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { date } from 'stepweave/validation'

const value = new Date('2026-01-01T00:00:00Z')
const pipeline = createBuilder({ date })
	.date()
const result = pipeline.execute(value)
```

## Factory signature

```ts
(): Step<unknown, Date, Issues<Own<{ notDate: { value: unknown; }; invalidDate: { value: Date; }; }>>, "sync", unknown, unknown>
```

## Own failures

- `notDate`: Expected Date
- `invalidDate`: Expected valid Date
