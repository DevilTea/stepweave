# strictObject

Validate declared own properties and reject undeclared own keys.

Validates declared own keys and rejects undeclared own string and symbol keys, including non-enumerable ones. Inherited properties do not count as extras and cannot satisfy required fields. Returns a fresh ordinary object with the same declared-field output type as object; exact own-key rejection is a runtime guarantee, not a TypeScript exact object type.

Unknown keys produce one unexpectedKeys issue at the object path, with frozen lists of observed and expected canonical keys. Fail-fast checks extras before reading declared values. Collect-all reports extras first, then visits declared fields in configured order.

Accepts owned synchronous unknown-input validation children and the existing optional positional fail-fast or collect-all policy. No callback form or implicit async promotion.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { strictObject, string } from 'stepweave/validation'

const v = createBuilder({ strictObject, string })
const pipeline = v.strictObject({ name: v.string() })
const result = pipeline.execute({ name: 'Ada' })
```

## Factory signature

```ts
<const A extends [shape: Readonly<Record<PropertyKey, ValidationChild<unknown, unknown>>>, policy?: Policy | undefined]>(...params: A): Step<unknown, ShapeOutput$1<Extract<(readonly unknown[] & A)[0], Readonly<Record<PropertyKey, ValidationChild<unknown, unknown>>>>>, Issues<Causes<AtArgs<StrictObjectContract, A>>>, "sync", unknown, unknown>
```

## Own failures

- `notObject`: Expected a non-array object
- `missingKey`: Missing required own property
- `unexpectedKeys`: Undeclared own properties

Child failures depend on the configured child Steps.
