# recursive

Bind a synchronous recursive pipeline

Bind a synchronous recursive Step or Pipeline during configuration. Supply the recursive output and error types explicitly; ordinary descendants retain their inferred types. The direct factory's optional third generic describes the input (default unknown); Fluent uses the current input type. The body must accept that input and produce an assignable output and error. The builder is called exactly once, not on each execution. Use its owned self reference only within the synchronous lexical binding's configured child graph.

The binding Definition has a frozen recursive metadata record with kind binding and a unique symbol id. The self leaf has kind reference and the same id. The body is an ordinary child; the reference has no children. Resolve reference edges against the enclosing binding rather than treating a reference's empty own failure inventory as its transitive inventory. No executable build callback is retained in params. The graph has no circular Definition pointers; generic Definition params may nevertheless include nonserializable values.

Each execution tracks the active path of input values using SameValueZero. Re-entering a value on the current path throws TypeError, including non-progressing primitive recursion. Sharing the same input across different branches is allowed; output alias preservation is not guaranteed. Failure Results retain the body's exact declared error contract, and exceptions propagate. A cycle is not a validation Failure. No arbitrary-depth or stack-independent guarantee; asynchronous and mutually recursive bindings are not supported. A closed synchronous recursive Step can be used in an async outer Pipeline. Do not call self directly during configuration, leak a free reference, or execute it from an opaque callback; use configured child handles or Pipeline composition.

**Execution mode:** sync

## Usage

```ts
import type { ErrorOf } from 'stepweave'
import { createBuilder } from 'stepweave'
import { recursive } from 'stepweave/steps'
import { array, object, string, unknown } from 'stepweave/validation'

interface Tree { name: string, children: Tree[] }
const v = createBuilder({ recursive, array, object, string, unknown })
// Derive the local shape's failures without a recursive type equation.
const _local = v.object({ name: v.string(), children: v.array(v.unknown()) })
type TreeError = ErrorOf<typeof _local>
const tree = v.recursive<Tree, TreeError>(self => v.object({
	name: v.string(),
	children: v.array(self),
}))
const input = { name: 'root', children: [{ name: 'leaf', children: [] }] }
const result = tree.execute(input)
```

## Factory signature

```ts
<O = typeof _missingContract, E = typeof _missingContract, I = unknown>(build: ContractBuild<I, O, E>): Step<I, O, E, "sync", unknown, unknown>
```

## Own failures

No declared own failures.

Child failures depend on the configured child Steps.
