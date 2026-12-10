# object

Validate declared own properties

Validates declared own keys and returns a new object containing those keys.

Accepts owned synchronous validation Steps (including unknown-input dependent Steps) and configured Pipelines, including fluent Builders. Child inputs must admit unknown and child failures must be validation issues or never. No callback form or implicit async promotion.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { object, string } from 'stepweave/validation'

const step = object({ name: string() })
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute({ name: 'a', extra: 1 })
```

## Factory signature

```ts
<const S extends Shape>(shape: S, policy?: Policy | undefined): Step<unknown, ShapeOutput<S>, Issues<Causes<Bound<ObjectContract, { O: ShapeOutput<S>; C: IssueCause<ErrorOf<ChildStep<S[keyof S]>>>; }>>>, "sync", unknown, unknown>
```

## Own failures

- `notObject`: Expected a non-array object
- `missingKey`: Missing required own property

Child failures depend on the configured child Steps.
