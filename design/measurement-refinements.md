# Measurement refinement research

Status: LR1–LR3 accepted 2026-12-09; the following research preceded implementation. Baselines: Stepweave main 2f47eef; Valchecker 38a71630495b4a0f23bcc04d501810cfcd9e7b6c.

## LR1 — Structural measurement predicates

Valchecker has eight corresponding Steps: isLengthAtLeast/AtMost/Exactly, isSizeAtLeast/AtMost/Exactly, isEmpty and isNotEmpty. The first six read a numeric property once and apply native >=, <= or ===. Their failures include the original value, configured bound and measured property. The last two prefer a numeric length, falling back to size; non-empty means strictly positive, not the complement of zero.

Stepweave already has minLength(minimum), structurally accepts { length: number }, preserves input, and uses native >=. Its existing tooShort failure lacks the observed length and a literal-bound type. The proposal changes that early public contract deliberately, before a release, to align with NR1 predicate failure naming and the legacy measurement snapshot.

| Factory | Input requirement | Predicate | Failure code | Payload in addition to value: V |
| --- | --- | --- | --- | --- |
| minLength(minimum) | { length: number } | length >= minimum | notMinLength | minimum: N, length: number |
| maxLength(maximum) | { length: number } | length <= maximum | notMaxLength | maximum: N, length: number |
| length(expected) | { length: number } | length === expected | notLength | expected: N, length: number |
| minSize(minimum) | { size: number } | size >= minimum | notMinSize | minimum: N, size: number |
| maxSize(maximum) | { size: number } | size <= maximum | notMaxSize | maximum: N, size: number |
| size(expected) | { size: number } | size === expected | notSize | expected: N, size: number |

All synchronous, success-channel, contract-first, original input V preserved (including readonly tuples, branded types and mutable object identity). N is the inferred configured number type; no output narrowing or implicit coercion. Read the property once, use the same snapshot for the comparison and failure payload. Getter exceptions follow the existing runtime exception policy, not a fabricated validation failure. Preserve native comparison semantics for any structural number (including negative/fractional, signed zero, infinities and NaN), with no construction rejection. The failure codes describe a failed predicate, not an asserted ordering such as tooShort for NaN. An accepted change requires updating existing minLength usage, type fixtures, catalogue and docs.

This is intentionally a structural contract, not an assertion about collection cardinality: string length counts UTF-16 code units, array length counts slots including holes, function length is arity, typed-array length counts elements, Set/Map size counts entries, Blob size counts bytes. Plain records have no implicit size.

## LR2 — Explicit emptiness measurement

Propose empty('length' | 'size') and notEmpty('length' | 'size'), where the selected key K must be numeric on the input. Both retain V; empty uses observed === 0, notEmpty uses observed > 0 (legacy semantics). Failure codes notEmpty and notNonEmpty respectively; payload { value: V, property: K, observed: number }. Definitions retain the operation and selected property parameter. No default key or automatic detection.

Why not preserve the old no-argument heuristic? For example:

```ts
const both = { length: 1, size: 0 }
const sizeOnly: { size: number } = both
// Legacy isEmpty inspects the hidden length, fails, and returns a length payload,
// while its conditional failure type promises a size payload.
empty('size')
	.run(success(sizeOnly)) // succeeds
empty('length')
	.run(success(both)) // fails
```

| Candidate | Tradeoff |
| --- | --- |
| Adaptive empty() with precise conditional payload | Unsound under structural subtyping; reject. |
| Adaptive empty() with honest union payload | Type-safe payload, but hidden property precedence and getter side effects; Definition does not identify the selected measure. |
| Separate emptyLength/emptySize and nonEmptyLength/nonEmptySize | Explicit and simple typing, but four public names for two operations. |
| Only length(0)/size(0) and minLength(1)/minSize(1) | No new names, but minimum 1 is not equivalent to positive for structural fractional measurements; loses the named emptiness intent. |
| Explicit selected key | Two operations, unambiguous and inspectable; one required argument and modest authoring-only type complexity. Recommended. |

A runtime key typed as 'length' | 'size' requires an input with both properties, since either can be selected. Reject incompatible direct and fluent usage instead of accepting a union of input capabilities. For -1 and NaN both empty and notEmpty fail; for 0.5 only notEmpty succeeds. This is not a logical complement for arbitrary structural numbers.

## LR3 — Smallest shared implementation layer

Keep length and size as six independent factories and explicit contract-first failure declarations. Each fixed property comparison is a read plus a comparison; a generic builder would need to encode property/parameter/failure-key combinations, potentially obscuring failure metadata and changing tree-shaking/Definition behavior. There is no observed need for a runtime higher-order abstraction or a new Core feature. Share structural types only if used repeatedly, and a private MeasurementInput<K> / key type for the selected-key pair. Do not add a public measure factory.

Prototype: ArgumentsDependent + Dependent suffices for a fixed measurement, with automatic fluent inference and no manual fluent override. For the selected-key family, a naive ArgumentsDependent<[property: Key]> + Record<this['args'][0], number> makes the unconfigured fluent gate require both keys, hiding empty on Set/string. An unparameterized ArgumentsDependent with input Record<Extract<this['args'][0], Key>, number> & ({ length: number } | { size: number }) keeps the unconfigured gate restricted to either measurement, and the configured input requires the selected key(s). The implementation needs one localized key assertion (args[0] as Extract<A[0], Key>) because TypeScript cannot establish the generic Extract identity. Crucially, the public direct and inferred fluent types require no assertions, overrides, or Core changes. If avoiding the local assertion is paramount, separate fixed-key factories remain the simpler alternative.

## Reproducible evidence

The prototype is intentionally outside production source, retained as a text fixture. From repo root:

```sh
probe=packages/stepweave/src/measurement-probe.unit.test.ts
test ! -e "$probe" || exit 1
trap 'rm -f "$probe"' EXIT
cp design/experiments/measurement-probe.ts.txt "$probe"
pnpm test:types
pnpm exec vitest run "$probe"
```

Node 24.20.0, TypeScript 6.0.3, Vitest 5.1.1: typecheck passed, three tests passed. Tests cover fixed-bound and selected-key precise failure types, readonly input, direct and fluent invalid combinations including union key, registry method names length and size, dual-property input, hidden getter not accessed, single observed getter read and exact failure payload, native negative/fractional/infinite/NaN comparisons (36 bound/observation pairs), sparse arrays, astral string, typed arrays, function arity, Map, Set and Blob, Definition params and failure codes. Prototype implements representative minLength and both selected-key predicates, not all six comparisons. Production implementation and canonical decisions followed after acceptance; the fixture remains the pre-implementation evidence.

## Future JSON Schema and JIT compatibility

[ECMAScript String type](https://tc39.es/ecma262/multipage/ecmascript-data-types-and-values.html#sec-ecmascript-language-types-string-type) measures UTF-16 code units. [JSON Schema 2020-12 validation §§6.3–6.4](https://json-schema.org/draft/2020-12/json-schema-validation#section-6.3.1) uses Unicode character length for strings, array item counts, and nonnegative integer limits. Do not translate a structural minLength to JSON Schema minLength generically: e.g. '😀'.length is 2, but it is a single Unicode code point. On a proven JSON array domain and valid bound, minLength maps to minItems and maxLength to maxItems; exact length maps to both. Size for generic structural objects has no safe automatic translation to property counts. Preserve the explicit key in Definitions for possible JIT lowering, with getter single-read and native numeric semantics unchanged. Unicode-aware text measurement should be a separate contract if needed.
