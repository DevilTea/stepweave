# string

String

Accepts primitive string values, without coercion.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { string } from 'stepweave/validation'

const step = string()
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute('hi')
```

## Factory signature

```ts
(): Step<unknown, string, Issues<{ readonly code: "notText"; readonly payload: { value: unknown; }; }>, "sync", unknown, unknown>
```

## Own failures

- `notText`: Expected string
