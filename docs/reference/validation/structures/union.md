# union

First successful branch

Tries branches in order and returns the first successful result.

Accepts owned synchronous validation Steps (including unknown-input dependent Steps) and configured Pipelines, including fluent Builders. Child inputs must admit unknown and child failures must be validation issues or never. No callback form or implicit async promotion.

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
<const B extends Branches>(branches: B): Step<unknown, Output<ChildStep<B[number]>>, [IssueCause<ErrorOf<ChildStep<B[number]>>>] extends [never] ? never : Issues<IssueCause<ErrorOf<ChildStep<B[number]>>>>, "sync", unknown, unknown>
```

## Own failures

No declared own failures.

Child failures depend on the configured child Steps.
