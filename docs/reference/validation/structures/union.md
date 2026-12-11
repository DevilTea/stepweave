# union

First successful branch

Tries branches in order and returns the first successful result.

Accepts owned synchronous validation Steps (including unknown-input dependent Steps) and configured Pipelines, including fluent Builders. Child inputs must admit unknown and child failures must be validation issues or never. No callback form or implicit async promotion.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { literal, union } from 'stepweave/validation'

const v = createBuilder({ literal, union })
const pipeline = v.union([v.literal('a'), v.literal('b')])
const result = pipeline.execute('b')
```

## Factory signature

```ts
<const A extends [branches: Branches]>(...params: A): Step<unknown, Output<ChildStep<Extract<(readonly unknown[] & A)[0], Branches>[number]>>, [IssueCause<ErrorOf<ChildStep<Extract<(readonly unknown[] & A)[0], Branches>[number]>>>] extends [never] ? never : Issues<IssueCause<ErrorOf<ChildStep<Extract<(readonly unknown[] & A)[0], Branches>[number]>>>>, "sync", unknown, unknown>
```

## Own failures

No declared own failures.

Child failures depend on the configured child Steps.
