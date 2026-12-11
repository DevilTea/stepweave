# variant

Select a branch by an own primitive discriminator.

Selects exactly one owned synchronous unknown-input validation child using an own discriminator property of a non-array object. Accepts a property key followed by nonempty readonly primitive-tag/child pairs. Numeric discriminator property keys are canonicalized to strings; tag values use Object.is equality, including NaN and distinct signed zeros, numeric/string distinction, symbols, null and undefined. Empty, malformed, sparse or duplicate-tag configuration throws TypeError. Snapshots each pair into Definition and indexes child definitions by stable numeric-string roles.

Missing own discriminator produces missingKey; a present unmatched value produces invalidDiscriminator with the original object, canonical discriminator, received value and frozen expected tags. Both use the discriminator data path. A selected child receives the original object and returns its output unchanged; only that child executes. Its failures retain their paths and gain variant provenance. Selection reads the discriminator once; a child can independently read it again.

Infers the union of possible child outputs, narrowed by overlapping known input discriminator types where available. Missing static property information conservatively admits all branches. Does not require child output to be an object or preserve the input discriminator; declare literal tag fields in object children to infer a discriminated output union. No callback, fallback or implicit async promotion.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { literal, number, object, string, variant } from 'stepweave/validation'

const v = createBuilder({ variant, object, literal, number, string })
const pipeline = v.variant(
	'type',
	['click', v.object({ type: v.literal('click'), x: v.number() })],
	['keypress', v.object({ type: v.literal('keypress'), key: v.string() })],
)
const result = pipeline.execute({ type: 'click', x: 42 })
```

## Factory signature

```ts
<const A extends [discriminator: PropertyKey, first: Row, ...rest: Row[]]>(...params: A): DependentStep<AtArgs<VariantContract, A>, "sync">
```

## Own failures

- `notObject`: Expected a non-array object
- `missingKey`: Missing own discriminator property
- `invalidDiscriminator`: No configured tag matches the discriminator

Child failures depend on the configured child Steps.
