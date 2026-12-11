# tuple

Validate ordered tuple segments

Validates an ordered tuple of synchronous validation children. A plain child consumes one input coordinate and appends its output as one element, even if it is an array. A spread descriptor `{ spread: child, take: count }` passes a fresh dense slice of the given nonnegative safe integer width to an array-output child and appends the child's output elements. Input and output widths need not be equal.

Multiple fixed-width spreads (including width zero) may appear anywhere. At most one spread may use `take: 'rest'`; it consumes the initial input length minus the total fixed width, including zero. Without rest the input must have exactly the fixed width; with rest it must have at least that width. Shape failures occur before any children execute. Sparse input positions are read as undefined (ordinary indexed reads, as with array). The output is a fresh dense array.

The default policy is fail-fast; collect-all visits all segments in configuration order, without overriding nested policies. Spread issue paths with a numeric first coordinate are rebased to the original input index; other paths remain unchanged. A `tuple-spread` provenance frame records the original input slice bounds, relative to the immediate tuple. Child provenance is retained.

Accepts owned synchronous unknown-input validation Steps and configured Pipelines; no implicit async or callback form. Invalid configuration or a spread returning a non-array despite its type throws TypeError. Configuration widths and child references are captured once; raw Definition params retain the usual nested-reference semantics. Multiple unbounded output spans widen where TypeScript cannot express separate variadic boundaries.

The `take` property may be omitted when the child exposes a usable input-boundary contract. Fixed tuples and array pipelines refined by `length(n)` supply numeric widths; a clean array pipeline supplies rest. Subsequent ordinary success transforms retain an already-established fixed input width, but interrupt length-preserving refinement. Recovery and raw-result operations erase the original boundary. An explicit width always wins. Two statically definite rest segments are rejected by the factory and fluent signatures; dynamic widths are still checked at configuration. Exact numeric width inference is budgeted; runtime widths remain exact even when their type widens to number.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { array, boolean, literal, string, tuple } from 'stepweave/validation'

const v = createBuilder({ array, boolean, literal, string, tuple })
const a = v.tuple([v.literal(1), v.literal(2)])
const b = v.tuple([v.literal(3), v.literal(4)])
const pipeline = v.tuple([
	{ spread: a },
	{ spread: v.array(v.boolean()) },
	{ spread: b },
	v.string(),
])
const result = pipeline.execute([1, 2, true, 3, 4, 'x'])
```

## Factory signature

```ts
<const A extends [config: Elements, policy?: Policy | undefined]>(...params: A & (0 extends 1 & ValidSegments<Extract<(readonly unknown[] & A)[0], Elements>> ? never : [ValidSegments<Extract<(readonly unknown[] & A)[0], Elements>>] extends [never] ? never : [ValidSegments<Extract<(readonly unknown[] & A)[0], Elements>>] extends [true] ? unknown : never)): Step<unknown, TupleOutput<Extract<(readonly unknown[] & A)[0], Elements>>, Issues<Causes<AtArgs<TupleContract, A>>>, "sync", { readonly kind: "local"; readonly terminal: TupleEvidence<Width<Extract<(readonly unknown[] & A)[0], Elements>>>; }, { initial: { readonly kind: "stepweave.validation/segment-width"; readonly take: Width<Extract<(readonly unknown[] & A)[0], Elements>>; }; refined: unknown; relation: unknown; clean: true; }>
```

## Own failures

- `notArray`: Expected array
- `notLength`: Expected exact tuple input length
- `notMinLength`: Expected minimum tuple input length

Child failures depend on the configured child Steps.
