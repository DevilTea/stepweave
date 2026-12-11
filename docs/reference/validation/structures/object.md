# object

Validate declared own properties

Validates declared own keys and returns a new object containing those keys.

Accepts owned synchronous validation Steps (including unknown-input dependent Steps) and configured Pipelines, including fluent Builders. Child inputs must admit unknown and child failures must be validation issues or never. No callback form or implicit async promotion.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { object, string } from 'stepweave/validation'

const v = createBuilder({ object, string })
const pipeline = v.object({ name: v.string() })
const result = pipeline.execute({ name: 'a', extra: 1 })
```

## Factory signature

```ts
<const A extends [shape: Readonly<Record<PropertyKey, ValidationChild<unknown, unknown>>>, policy?: Policy | undefined]>(...params: A): Step<unknown, ShapeOutput$1<Extract<(readonly unknown[] & A)[0], Readonly<Record<PropertyKey, ValidationChild<unknown, unknown>>>>>, Issues<Causes<AtArgs<ObjectContract, A>>>, "sync", unknown, unknown>
```

## Own failures

- `notObject`: Expected a non-array object
- `missingKey`: Missing required own property

Child failures depend on the configured child Steps.
