# union

First successful branch

Tries branches in order and returns the first successful result.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { literal, union } from 'stepweave/validation'

const step = union([literal('a'), literal('b')])
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute('b')
```

## Factory signature

```ts
<const B extends Branches>(branches: B): Step<unknown, BranchOutput<B>, [IssueCause<ErrorOf<B[number]>>] extends [never] ? never : Issues<IssueCause<ErrorOf<B[number]>>>, "sync">
```

## Own failures

No declared own failures.

Child failures depend on the configured child Steps.
