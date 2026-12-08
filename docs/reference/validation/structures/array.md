# array

Array

Validates array elements in index order using an owned child Step.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { array, string } from 'stepweave/validation'

const step = array(string(), 'collect-all')
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute(['a', 'b'])
```

## Factory signature

```ts
<O, E = never>(item: Step<unknown, O, Issues<E>, "sync">, policy?: Policy | undefined): Step<unknown, O[], Issues<Causes<Bound<ArrayContract, { O: O; E: E; }>>>, "sync">
```

## Own failures

- `notArray`: Expected array

Child failures depend on the configured child Steps.
