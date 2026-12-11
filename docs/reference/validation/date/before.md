# before

Strictly before the configured Date.

Requires a typed Date, and checks its native time value is strictly before the configured Date. Equality, Invalid Date and values without the Date internal slot fail; the input identity and subtype are preserved on success. Use date() first for unknown input.

The bound must be a genuine, valid Date; invalid configuration throws TypeError. The bound epoch in milliseconds is captured once at configuration and stored as boundTime in the failure payload and as a numeric Definition parameter. Mutating the caller's bound cannot change the comparison. The input's time is observed at each execution, ignoring overridden getTime methods. No date parsing or time-zone conversion is performed.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { before, date } from 'stepweave/validation'

const bound = new Date('2026-01-02T00:00:00Z')
const value = new Date('2026-01-01T00:00:00Z')
const pipeline = createBuilder({ date, before })
	.date()
	.before(bound)
const result = pipeline.execute(value)
```

## Factory signature

```ts
(bound: Date): DependentStep<BeforeContract, "sync">
```

## Own failures

- `notBefore`: Expected date before bound
