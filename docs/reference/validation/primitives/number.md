# number

Number

Accepts every primitive JavaScript number, including NaN, positive and negative Infinity, signed zero, fractional numbers and unsafe integers. Does not coerce strings or accept boxed numbers. Use numeric refinement Steps for more restrictive checks.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { number } from 'stepweave/validation'

const v = createBuilder({ number })
const pipeline = v.number()
const input = 42
const result = pipeline.execute(input)
```

## Factory signature

```ts
(): Step<unknown, number, Issues<{ readonly code: "notNumber"; readonly payload: { value: unknown; }; }>, "sync", unknown, unknown>
```

## Own failures

- `notNumber`: Expected number
