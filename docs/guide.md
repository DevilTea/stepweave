# Getting started

Build a pipeline from named factories.

```ts
import { createBuilder } from 'stepweave'
import { trim } from 'stepweave/steps'
import { minLength, string } from 'stepweave/validation'

const pipeline = createBuilder({ string, trim, minLength })
	.string()
	.trim()
	.minLength(3)
```

See the [machine-readable catalog](/catalog.json) and the generated reference.

## Composing collection Pipelines

Configured validation Pipelines can be passed directly as children. For a tuple spread, the child can supply a known input width, so you do not need to repeat it.

```ts
import { createBuilder } from 'stepweave'
import { array, length, number, string, tuple } from 'stepweave/validation'

const v = createBuilder({ array, length, number, string, tuple })
const pair = v.array(v.number())
	.length(2)
const pipeline = v.tuple([{ spread: pair }, v.string()])
// Success value: [number, number, string]
```

A fixed input width is independent of the number of output elements. If the child does not establish its original input width, supply an explicit take.

A finite record key domain must provide every required destination. Literal and oneOf can supply that domain automatically; other finite key pipelines may require a concrete requiredKeys tuple.

## Authoring contextual evidence

Evidence is an optional, trusted declaration for success-channel factory authors. Declare its shape in the factory contract, then pass the configured metadata alongside execute to step. For example:

```ts
import { defineStepFactory } from 'stepweave'

const nonempty = defineStepFactory('nonempty', { mode: 'sync' })
	.description('Create a nonempty array')
	.contract<{
	input: unknown
	output: number[]
	readonly evidence: { readonly outputFact: 'example/nonempty' }
}>()
	.implement(({ step }) => () => step({
		evidence: { outputFact: 'example/nonempty' },
		execute: ({ success }) => success([42]),
	}))
	.build()
```

Dependent contracts can examine this fact using currentEvidence. A successor can declare preservesOutput for a compatible fact, establish a new fact (which takes precedence), or omit the declaration to clear it. Raw and recovery operations clear facts. A nested Pipeline carries only independently established facts; it does not reapply its last local preservation rule to the outer context. Direct run and forInput use the conservative default rather than assuming the caller's preceding operations. Evidence does not change the Result or add a runtime proof check.

Use stable namespaced identifiers. Definition evidence is inspectable and its outer object is frozen; authors must snapshot nested metadata before supplying it. It is not necessarily JSON serializable (for example unique symbols). Arbitrary transforms and trusted Fluent overrides cannot be verified merely by inspecting their declared types.

## Authoring argument-dependent factories

Use ArgumentsDependent when the configured Step type depends on the actual factory arguments. Declare params separately to avoid widening the inferred argument, especially when arguments contain object keys or tuples. The optional (when declared, required) readonly argsValid property narrows valid calls after inference. It applies to both direct factory and inferred fluent calls, and must evaluate to true.

```ts
import type { ArgumentsDependent } from 'stepweave'
import { createBuilder, defineStepFactory } from 'stepweave'

interface LabelContract extends ArgumentsDependent {
	params: [value: string]
	input: unknown
	output: this['args'][0]
	readonly argsValid: [Extract<this['args'][0], ''>] extends [never] ? true : false
}

const label = defineStepFactory('example/label', { mode: 'sync' })
	.description('Produce a configured label')
	.contract<LabelContract>()
	.implement(({ step }) => <const A extends LabelContract['params']>(...args: A) => step<A>(({ success }) => success(args[0])))
	.build()

const pipeline = createBuilder({ label })
	.label('ready')
// Success value: 'ready'
```

This is a static contract, not a runtime validator. Authors must still check configuration when necessary, particularly for arguments whose static type cannot identify invalid values. Dependent can be combined with ArgumentsDependent when output or failure types also depend on the preceding Pipeline value. Use Generic and fluentOverride only where the inferred signature is insufficient, such as explicit type parameter overloads.

## Custom predicates, recovery and type assertions

Register refine for ordinary boolean predicates and TypeScript type guards. Register refineAsync for explicit asynchronous checks; it preserves the current type. Both report a declared predicateFailed issue when false. For domain-specific failure inventories, author a validation factory instead.

Use recover to produce a fallback value for Result failures, or recoverToResult to choose a new success or failure (including explicitly returning the original failure). Thrown exceptions and rejected promises are not automatically converted into failures. Async counterparts require async mode.

An `input<T>()` boundary declares the static input type, not a runtime check. The unknown() Step widens output to unknown; explicit `transform(value => value as T)` or `transform<any>(value => value)` is a TypeScript escape hatch, not runtime validation.
