# instance

Validate native instanceof against a configured constructor.

Uses JavaScript instanceof with a configured concrete or abstract constructor. Success retains the original input. Failure includes the original value and constructor reference. Native prototype-chain semantics apply, including subclasses, forged prototypes and realm differences.

For ordinary constructors, the output is their InstanceType. If the static constructor type exposes a custom Symbol.hasInstance type predicate, output is the predicate target; a visible non-predicate hook yields unknown. Static types cannot detect dynamically installed or type-erased hooks, and the library trusts user-declared type predicates.

The constructor is executable configuration retained by reference, rather than a portable or immutable data snapshot. Later prototype or hook mutations can affect execution. Non-function configuration throws TypeError; native instanceof exceptions (including exceptions from hooks) propagate rather than becoming a declared validation failure.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { instance } from 'stepweave/validation'

class User {
	name = 'Ada'
}
const value = new User()
const pipeline = createBuilder({ instance })
	.instance(User)
const result = pipeline.execute(value)
```

## Factory signature

```ts
<const A extends [expected: Constructor]>(...params: A): Step<unknown, InstanceOutput<(readonly unknown[] & A)[0]>, Issues<{ readonly code: "notInstance"; readonly payload: { value: unknown; expected: (readonly unknown[] & A)[0]; }; }>, "sync", unknown, unknown>
```

## Own failures

- `notInstance`: Expected instanceof match
