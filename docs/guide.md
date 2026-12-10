# Getting started

Build a pipeline from named factories.

```ts
import { createPipeline } from 'stepweave'
import { trim } from 'stepweave/steps'
import { minLength, string } from 'stepweave/validation'

const pipeline = createPipeline({
	mode: 'sync',
	steps: [string(), trim(), minLength(3)],
})
```

See the [machine-readable catalog](/catalog.json) and the generated reference.

## Composing collection Pipelines

Configured validation Pipelines can be passed directly as children. For a tuple spread, the child can supply a known input width, so you do not need to repeat it.

```ts
import { createBuilder } from 'stepweave'
import { array, length, number, string, tuple } from 'stepweave/validation'

const v = createBuilder({ array, length, number, string, tuple })
const pair = v.array(v.number()).length(2)
const pipeline = v.tuple([{ spread: pair }, v.string()])
// Success value: [number, number, string]
```

A fixed input width is independent of the number of output elements. If the child does not establish its original input width, supply an explicit take.

A finite record key domain must provide every required destination. Literal and oneOf can supply that domain automatically; other finite key pipelines may require a concrete requiredKeys tuple.

## Authoring contextual evidence

Evidence is an optional, trusted declaration for success-channel factory authors. Declare its shape in interfaces, then pass the configured metadata alongside execute to step. For example:

```ts
import { createStepFactory } from 'stepweave'

const nonempty = createStepFactory('nonempty', { mode: 'sync' })
	.description('Create a nonempty array')
	.interfaces<{
		input: unknown
		output: number[]
		readonly evidence: { readonly outputFact: 'example/nonempty' }
	}>()
	.implement(({ step }) => () => step({
		evidence: { outputFact: 'example/nonempty' },
		execute: ({ success }) => success([42]),
	}))
	.done()
```

Dependent contracts can examine this fact using currentEvidence. A successor can declare preservesOutput for a compatible fact, establish a new fact (which takes precedence), or omit the declaration to clear it. Raw and recovery operations clear facts. A nested Pipeline carries only independently established facts; it does not reapply its last local preservation rule to the outer context. Direct run and forInput use the conservative default rather than assuming the caller's preceding operations. Evidence does not change the Result or add a runtime proof check.

Use stable namespaced identifiers. Definition evidence is inspectable and its outer object is frozen; authors must snapshot nested metadata before supplying it. It is not necessarily JSON serializable (for example unique symbols). Arbitrary transforms and trusted Fluent overrides cannot be verified merely by inspecting their declared types.
