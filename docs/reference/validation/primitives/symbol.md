# symbol

Symbol

Accepts primitive symbols, including well-known and globally registered symbols, preserving symbol identity. Does not accept boxed symbols or coerce other values.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { symbol } from 'stepweave/validation'

const step = symbol()
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const input = Symbol('id')
const result = pipeline.execute(input)
```

## Factory signature

```ts
(): Step<unknown, symbol, Issues<{ readonly code: "notSymbol"; readonly payload: { value: unknown; }; }>, "sync", unknown, unknown>
```

## Own failures

- `notSymbol`: Expected symbol
