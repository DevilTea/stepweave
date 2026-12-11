# Stepweave

Typed, inspectable Result pipelines. Validation is one application of the core, not a requirement for using it.

**Status:** First built-in migration pass complete, not yet released on npm. Public API and compatibility remain under review before the first release. See the [current design decisions](https://github.com/DevilTea/stepweave/blob/main/design/decisions.md) and [migration roadmap](https://github.com/DevilTea/stepweave/blob/main/design/migration.md).

## Compose and execute

```ts
import { createBuilder } from 'stepweave'
import { trim } from 'stepweave/steps'
import { minLength, string } from 'stepweave/validation'

const pipeline = createBuilder({ string, trim, minLength })
	.string()
	.trim()
	.minLength(3)

pipeline.execute(' hello ') // { ok: true, value: 'hello' }
pipeline.definition
```

Builder roots are reusable and immutable, and create independent executable Pipelines. Register only the methods you need; the registry is not a global singleton.

```ts
import { createBuilder } from 'stepweave'
import { trim } from 'stepweave/steps'
import { minLength, string } from 'stepweave/validation'

const base = createBuilder({ string, trim })
const validation = base.register({ minLength })

const pipeline = validation.string()
	.trim()
	.minLength(3)
```

Builder roots default to sync. Select async with `base.async()` before the first Step or `input<T>()`. First-Step invocation implicitly initializes unknown input; `input<T>()` explicitly chooses a typed input or creates an empty Pipeline. Only Pipelines expose execute, definition and asStep. Register extensions before choosing async or starting a Pipeline; duplicate and reserved method names are rejected. Extensions do not mutate the original registry. Native entries with an explicit Context receiver use the explicit input() entry point to preserve their native generic/overload signatures.

Direct registration infers fixed, input-dependent, and supported argument-dependent factory signatures. Generic or overloaded factories that cannot be inferred precisely remain usable with `use(factory(...args))`. Authors can supply an optional type-only Fluent signature. Explicit native registry entries remain available for advanced integrations. There is no separate `fromFactory` adapter.

### Typed failures

Reusable named factories declare contracts before implementation. The authoring phases guide the author to provide code documentation, policy metadata and a compatible implementation.

```ts
import { defineStepFactory } from 'stepweave'

interface NonEmptyContract {
	input: string
	output: string
	failures: { empty: void }
}

const nonEmpty = defineStepFactory('nonEmpty', { mode: 'sync' })
	.description('Reject empty strings.')
	.contract<NonEmptyContract>()
	.failureDocs({ empty: { description: 'Empty string' } })
	.implement(({ step }) => () => step(({ value, success, fail }) =>
		value.length ? success(value) : fail('empty'),
	))
	.build()
```

A configured Step owns immutable structural metadata and a Result-to-Result executor. Each configured Definition has a private, unique runtime association. A Pipeline derives its execution references from its ordered Definition nodes once at construction. Its executor retains the same Result-to-Result semantics; there is no mandatory compilation phase. Factory operation identity is distinct from configured Definition identity and does not rely on the display name. Named factories have synchronous configuration; execution mode is declared separately. The shallow argument snapshot retains the original references; it does not deep-clone input or configuration. Failure docs and child links are structurally frozen. Call `getImplementationSource(step.definition)` for optional original callback source; this is diagnostic text only, not semantic proof or an executable serialized definition.

### Fluent override

Fixed factories infer their Fluent signature automatically. An author may explicitly override the signature for a complex generic or overloaded factory, without writing a second runtime implementation:

```ts
import type { Bound, Configured, FluentOverride, Generic, Next } from 'stepweave'
import { defineStepFactory } from 'stepweave'

interface EchoContract extends Generic<{ T: string | number }> {
	input: unknown
	output: this['generics']['T']
	factory: <T extends string | number>(value: T) => Configured<Bound<EchoContract, { T: T }>, 'sync'>
}

interface EchoFluent extends FluentOverride {
	method: <const T extends string | number>(value: T) => Next<this, T>
}

const echo = defineStepFactory('echo', { mode: 'sync' })
	.description('Return a configured value.')
	.contract<EchoContract>()
	.implement(({ step }) => <T extends string | number>(value: T) =>
		step<{ T: T }>(({ success }) => success(value)),
	)
	.fluentOverride<EchoFluent>()
	.build()
```

`Next` models a success-channel append, retaining earlier failure types. Use an explicit Builder return type for recovery and whole-Result operations. `fluentOverride<T>()` is intentionally trusted, not a proof of the runtime signature: it cannot replace the declared execution contract, mode or input/error availability gate, but an incorrect override can misrepresent arguments, output or errors.

### Ownership and inspection

Configure Pipelines through the Fluent Builder. Named factories configure Steps for registration or use; inline helpers are Builder methods. The core also owns dependent and case projections. Hand-constructed objects and spreads of legitimate Steps are rejected at composition boundaries, even if TypeScript accepts the structural copy. Children and pipelines enforce the same rule. A plugin should share the host's Stepweave runtime instance (for example, a peer dependency). Distinct independently loaded copies cannot directly exchange Steps; explicitly wrap foreign execution in a local Result callback or factory. Such a bridge does not automatically import foreign metadata.

The `Input<T>`, `Output<T>`, and `ErrorOf<T>` type helpers inspect a success-channel Step, a dependent Step at its declared input bound, or a configured Pipeline. They do not describe RawStep, RecoveryStep or an unspecialized CaseStep; use case or asUnion before inspecting a CaseStep.

Definition metadata is not executable serialization. Optional analysis, JSON Schema conversion and JIT can use in-process operation identity and runtime references, but those APIs are not provided by this implementation baseline. JSON compatibility, exact input acceptance, and callback semantic equivalence must not be inferred from raw metadata or source text.

Inline helpers intentionally infer their contracts from callbacks:

- `transform` lifts ordinary values; `transformToResult` returns a Result directly.
- `recover` and `recoverToResult` consume the failure channel; successful upstream values pass through unchanged.
- `handleResult` explicitly handles the whole Result.
- The corresponding `Async` variants create async Steps. Sync plain-value helpers do not auto-await Promise payloads. Async explicit-Result helpers await the envelope, not its payload.
- Exceptions and rejections propagate. Sync pipelines only accept sync Steps. Async pipelines always return a Promise and accept sync or async Steps.

Named steps use declared failure codes with own, forward or project policy. Forward preserves returned child failure identity; project constructs a declared domain error. These checks detect common implementation mistakes, not arbitrary incorrect runtime payloads or malicious callbacks. Inline Result callback failures are statically inferred, with opaque runtime inventory.

## Validation

`defineValidationStepFactory` adapts the named authoring lifecycle. It derives nonempty issue lists from own and child causes. The representative sync factories are `string`, `literal`, `minLength`, `array`, `object` and `union`. Arrays and objects accept fail-fast or collect-all. Object validates declared required own keys (missing is distinct from present undefined), ignores extra keys, and reconstructs output. Union evaluates a nonempty ordered list of configured Steps until the first success, or gathers all branch issues; provenance uses branch indices separate from data paths. Accept owned sync Pipelines directly as validation children. These are not full Valchecker compatibility implementations.

```ts
import { createBuilder } from 'stepweave'
import { toStandardSchema } from 'stepweave/standard-schema'
import { array, literal, object, string } from 'stepweave/validation'

const v = createBuilder({ object, string, array, literal })
const pipeline = v.object({ name: v.string(), tags: v.array(v.literal('tag')) })
const schema = toStandardSchema(pipeline, issue => issue.cause.code)
```

The outgoing Standard Schema V1 adapter accepts unknown-input validation pipelines. Install `@standard-schema/spec` for its TypeScript declarations; the adapter has no runtime dependency on it.

## Scope and verification

The public entry points are `stepweave`, `stepweave/steps`, `stepweave/validation`, and `stepweave/standard-schema`. There is no public analysis or presets entry point. Runtime case variants support the success channel with own failure policy; explicitly specialize with case or use asUnion rather than reverse-infer overloads. Dependent recovery/raw and case-specific projection/children are deferred. Generic runtime cases rely on declared selectors. Structural validation factories and recursive self bindings are synchronous; a closed synchronous Pipeline may be used in an async Pipeline. The first built-in migration pass is complete, with intentional behavioral differences from Valchecker and strict JSON serialization deferred. Engineering checks cover type scalability, bundle size and selective tree shaking; numerical performance and coverage thresholds are not release guarantees.

From the workspace root:
```sh
pnpm --filter stepweave typecheck
pnpm exec vitest run packages/stepweave --coverage.enabled=false
pnpm --filter stepweave build
pnpm --filter stepweave test:contracts
```
