# bigint

Bigint

Accepts primitive bigint values of any magnitude or sign. Does not coerce numbers or strings, or accept boxed bigint values.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { bigint } from 'stepweave/validation'

const step = bigint()
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const input = 42n
const result = pipeline.execute(input)
```

## Factory signature

```ts
(): Step<unknown, bigint, Issues<{ readonly code: "notBigint"; readonly payload: { value: unknown; }; }>, "sync", unknown, unknown>
```

## Own failures

- `notBigint`: Expected bigint
