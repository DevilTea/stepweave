# bigint

Bigint

Accepts primitive bigint values of any magnitude or sign. Does not coerce numbers or strings, or accept boxed bigint values.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { bigint } from 'stepweave/validation'

const v = createBuilder({ bigint })
const pipeline = v.bigint()
const input = 42n
const result = pipeline.execute(input)
```

## Factory signature

```ts
(): Step<unknown, bigint, Issues<{ readonly code: "notBigint"; readonly payload: { value: unknown; }; }>, "sync", unknown, unknown>
```

## Own failures

- `notBigint`: Expected bigint
