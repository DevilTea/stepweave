# Core concepts

Stepweave combines a fluent, context-aware authoring experience with explicit registration of tree-shakable named factories. Unlike a validation-only schema abstraction, the core describes typed Result pipelines.

## Result and execution

A Result is either a success containing a value or a failure containing a typed error. Each operation declares its execution mode and channel. The success channel advances the successful value; recovery handles failure; whole-Result operations can handle both.

```ts
import { createBuilder } from 'stepweave'
import { string } from 'stepweave/validation'

const name = createBuilder({ string })
	.string()
	.transform(value => value.toUpperCase())
	.recover(() => 'UNKNOWN')

name.execute('Ada')
name.execute(42)
```

A synchronous pipeline returns a Result directly. An asynchronous pipeline must be selected explicitly and always returns a Promise of Result. Exceptions and rejected promises propagate instead of becoming implicit validation failures.

## Step, Factory and Builder

A **Factory** configures a reusable Step; a **Step** owns immutable structural metadata and privately associated execution. A **Builder root** is a reusable registry, not an executable pipeline. Invoking its first operation (or input) starts an independent Pipeline.

```ts
import { createBuilder } from 'stepweave'
import { trim } from 'stepweave/steps'
import { minLength, string } from 'stepweave/validation'

const base = createBuilder({ string, trim })
const validation = base.register({ minLength })
const shortText = validation.string()
	.trim()
	.minLength(2)
const generalText = base.string()
	.trim()
```

A configured Pipeline can be composed directly with use; named factories are also usable directly. The compiler tracks the current input, output, failure channel and mode to determine which operations can follow.

## Definitions and ownership

A Pipeline definition records its ordered Step definitions. Each configuration can expose operation names, arguments, child roles, mode and declared failure descriptions. These are inspectable structural facts, not a portable program or JSON Schema. Closures, constructors, symbols and arbitrary callback semantics cannot be reconstructed from metadata. Operation identity and execution references are private to the framework instance.

## Validation as a domain adapter

Validation factories provide typed issue lists with paths and branch provenance. Structural validators accept configured synchronous children. The outgoing Standard Schema adapter supports integration where consumers accept Standard Schema V1.

See [the guide](/guide), [compatibility](/compatibility) and the [Step reference](/reference/validation/primitives/string).
