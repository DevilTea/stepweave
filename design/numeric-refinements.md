# Numeric refinement migration

Status: NR1–NR3 accepted 2026-12-08; research evidence below precedes implementation. Source: Valchecker `38a71630495b4a0f23bcc04d501810cfcd9e7b6c`, Stepweave `07e2484` (merged PR #2). The merged engineering and primitive baseline passed [PR CI](https://github.com/DevilTea/stepweave/actions/runs/48092102850) and [main CI](https://github.com/DevilTea/stepweave/actions/runs/48092611216), including Node 24 full checks and Node 22 exact-tarball runtime. No release.

## NR1 — accepted range and property contracts

These are sync success-channel refinements: caller supplies an already typed numeric input; compose with number() or bigint() at an unknown-input boundary. Output preserves the current input type (including literals, same-kind unions and branded numbers), not the operand type or a broad primitive. No coercion. Framework execution routes existing failures around success callbacks; these steps do not add an unknown-input primitive check.

| Legacy | Factory | Operand and predicate | Own failure |
| --- | --- | --- | --- |
| isAtLeast | atLeast | minimum; value >= minimum | notAtLeast |
| isAtMost | atMost | maximum; value <= maximum | notAtMost |
| isGreaterThan | greaterThan | minimum; value > minimum | notGreaterThan |
| isLessThan | lessThan | maximum; value < maximum | notLessThan |
| isFinite | finite | Number.isFinite(value) | notFinite |
| isInteger | integer | Number.isInteger(value) | notInteger |
| isSafeInteger | safeInteger | Number.isSafeInteger(value) | notSafeInteger |
| isNaN | isNaN | Number.isNaN(value) | notNaN |

Range payloads carry the exact input value type and exact configured bound type: { value: V, minimum: N } or { value: V, maximum: N }. Property payloads carry { value: V }. No redundant target discriminant (the primitive kind is evident from value and bound); existing distinct legacy issue codes, custom messages and target field are not carried forward. Negated predicate codes are accurate even for unordered NaN; e.g. NaN is not at least 3, but is not below 3.

Legacy comparisons are direct native comparisons; a NaN bound is allowed and never matches. NaN value also fails any range; infinities follow native ordering, and signed zeros compare equal (preserve the original value). Numeric properties use the four native noncoercing Number predicates and only accept number input. Bigint remains eligible for ranges but not for these number-only property steps. No additional operand policy for ranges. A single-kind numeric operand is required statically. Mixed number/bigint input and parameters and ambiguous union-kind values are rejected without an explicit narrowing; same-kind unions remain allowed.

## NR2 — argument-dependent vs generic authoring

The same-kind rule is consequential for divisibility, where native mixed number/bigint remainder throws. Preserve it uniformly instead of giving the ordering APIs a mixed-domain exception.

Experiments (source-level TypeScript 6.0.3 + Vitest 5.1.1, Node 24.20.0):
- ArgumentsDependent<[minimum: number | bigint]> combined with Dependent inferred literal payloads and input types, with automatic fluent registration, direct run, use and tuple checks. However, a variable of type number | bigint produces a step accepting either kind; a runtime number bound can then be applied to bigint input.
- ArgumentsDependent<[minimum: number] | [minimum: bigint]> rejects a bare ambiguous operand but reports TS2345 inside the generic implementation (the intersection of readonly tuple union and A makes the parameter property unresolved as never). A localized assertion can make it compile, but spreading a variable of type [number] | [bigint] still creates a step accepting both kinds. That assertion does not solve the contract gap.
- Generic<{ N: number | bigint }> plus Dependent and a const N parameter constrained by Single<N> rejects ambiguous operands, including spread tuple unions, with no authoring casts. Explicit fluent override models compatibility and preserves contextual types. Tested positive direct and fluent calls, tuple pipeline, same-kind literal unions, branded input, async pipeline mode; negative mismatched direct run, builder use, registered call, tuple, ambiguous operand/tuple spread, mixed input union and string input. Every expected negative diagnostic and exact result assertion passed. The runtime test confirmed success/failure, exact bound payload, NaN and signed-zero behavior.
- A simple number-only dependent property (finite) needs no Generic or fluent override; inferred registered signature preserves literal input and rejects bigint and unknown.

Recommended minimal shared layer: numeric-kind/compatibility type helpers for the four ranges (and future multipleOf), not a public abstraction, no new core authoring phase. Direct declarations still own operation, failure inventory, predicate and descriptions. The generic approach takes a little more authored type code but avoids assertions and preserves strict same-kind behavior. A representative probe:

```ts
type Numeric = number | bigint
type Kind<T> = T extends number ? number : bigint
type Single<N> = [N] extends [number] ? unknown : [N] extends [bigint] ? unknown : never
type Compatible<V, N> = [V] extends [Kind<N>] ? unknown : never

interface RangeFailure<V, N> {
	notAtLeast: { value: V, minimum: N }
}
interface Minimum extends ValidationContract, Generic<{ N: Numeric }>, Dependent {
	input: Kind<this['generics']['N']>
	output: this['currentInput']
	failures: RangeFailure<this['currentInput'], this['generics']['N']>
	factory: <const N extends Numeric>(minimum: N & Single<N>) =>
	Configured<Bound<Minimum, { N: N }>, 'sync'>
}
interface MinimumFluent extends FluentOverride {
	method: <const N extends Numeric>(minimum: N & Single<N> & Compatible<this['value'], N>) =>
	Next<this, this['value'], Issues<Own<RangeFailure<this['value'], N>>>>
}
const atLeast = createValidationStepFactory('atLeast', { mode: 'sync' })
	.description('Minimum inclusive')
	.interfaces<Minimum>()
	.failures({ notAtLeast: { description: 'Expected a value at least the minimum' } })
	.dependent()
	.implement(({ step }) => <const N extends Numeric>(minimum: N & Single<N>) =>
		step<{ N: N }>(({ value, success, fail }) =>
			value >= minimum ? success(value) : fail('notAtLeast', { value, minimum })))
	.fluent<MinimumFluent>()
	.done()
```

Prototype used belowMinimum as its experimental identifier; proposed notAtLeast is a naming change, not a validated public export. No runtime or core changes have been retained. Use source and exact installed export positive/negative type tests for all range units, with boundary and payload checks.

## NR3 — defer multipleOf pending numerical semantics

Legacy rejects zero and nonfinite divisors at construction; accepts negative finite divisors. Bigint uses exact remainder. Number uses exact zero remainder, otherwise reconstructs nearest integral multiple and compares absolute distance with max(1, abs(value), abs(reconstructed)) *Number.EPSILON* 8. Legacy tests explicitly cover the tolerance boundary, ordinary decimal expressions and larger quotients.

The actual legacy helper was extracted from source and transpiled/executed unchanged (not a reimplementation). Observed:

| Value | Divisor | JS remainder | Legacy matches |
| --- | --- | --- | --- |
| 0.3 | 0.1 | 0.09999999999999998 | true |
| 0.1 + 0.2 | 0.1 | 2.7755575615628914e-17 | true |
| 1e-16 | 1e-15 | 1e-16 | true |
| 1e-18 | 1e-10 | 1e-18 | true |
| 1e16 | 3 | 1 | true |
| 1e15 + 0.25 | 1 | 0.25 | true |
| Number.MIN_VALUE | 1 | Number.MIN_VALUE | true |

The absolute floor makes tiny nonzero values match zero multiples; the magnitude tolerance can exceed the spacing between multiples and then accept fractional or nondivisible integers. Do not copy this implicitly. Exact binary remainder is deterministic but rejects decimal values such as 0.3 / 0.1; explicit approximate semantics need a bounded tolerance policy and further oracle-based tests. Recommend separate research before choosing the contract, preserving exact bigint and invalid-divisor construction checks. No implemented multipleOf yet.

## Implementation plan (historical)

Obtain decisions on names/failure payloads, strict kind handling and splitting multipleOf research. After acceptance, implement eight units through standard scaffolding, use the fixed baseline and packed declaration checks, then PR/CI/merge. Do not alter core or introduce numerical tolerance by implication.

## Implementation verification (2026-12-08)

NR1–NR3 implemented. Eight Step Units with individual boundary tests, declared failure inventory, exact type tests, and example/documentation; a shared composition suite exercises prior failure forwarding, nested path, async builder and 200 generated number pairs plus 200 generated bigint pairs. The packed declaration consumer tests positive direct and registered signatures for all eight factories and negative numeric-kind/ambiguous-operand cases, including spread tuples. Packed tree-shaking checks exclude unselected refinements and primitive factories. No Core, runtime dependency, or divisibility implementation change.

- Full Node 24.20.0 pnpm check passed: 81 tests in 36 files, 15 scalability fixtures, 8 bundle scenarios, lint, 22 executable documentation examples, docs build, and packed contract tests.
- Node 22.22.1 passed runtime verification of the same tarball with and without the optional peer, including all 22 examples.
- Coverage: statements 96.03%, branches 92.20%, functions 99.44%, lines 95.33%; all eight new runtime implementations report 100% on all four metrics.
- All 15 fixed type fixtures retain the exact historical instantiation counts. Six non-expansion bundle scenarios remain unchanged; all-validation is 4700 bytes gzip (+367 versus PM1–PM4, +621 versus R3), all-public is 6434 bytes (+372 versus PM1–PM4, +614 versus R3).

Follow-up: [divisibility contract research](divisibility-contract.md) evaluates exact binary and canonical decimal semantics, rounded division and bounded approximation against independent reference predicates. The proposed multipleOf contract remains pending acceptance.
