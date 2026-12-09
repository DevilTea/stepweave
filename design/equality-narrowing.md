# Equality and narrowing research

Status: accepted 2026-12-09 (EN1–EN4). Historical research below; production implementation follows the accepted contracts. Research baselines: Stepweave main 7fe176c; Valchecker 38a71630495b4a0f23bcc04d501810cfcd9e7b6c.

## Legacy and current contracts

Valchecker isDefined, isNonNull and isNonNullish exclude undefined, null and both, respectively. The legacy fluent signatures hide a refinement when its target is impossible. They narrow any/unknown to a corresponding non-nullish domain. isEqualTo and isOneOf use Object.is for primitive expectations and require statically compatible expectations in fluent usage. isOneOf snapshots a nonempty array, freezes the payload member array, and records literal-member metadata. Legacy literal also uses Object.is but is a distinct initial-method contract (excludes null and undefined). Stepweave already has a single primitive literal including null and undefined; its runtime predicate is identical to the proposed equality refinement, but its fixed output ignores preceding input type. It returns the configured primitive, which is SameValue-equivalent to the received value. Existing untyped callers can pass object references or omit the argument; the typed signature does not permit that, and empty args do not describe the actual undefined predicate.

## EN1 — Nullish narrowing

Propose synchronous, parameterless dependent factories accepting unknown throughout a pipeline. Their outputs are the intersection of the current input and the accepted value domain; treat any as untrusted and substitute the domain rather than retaining any. Keep failures declared even for an input statically excluding the rejected value (no conditional failure inventory and no hidden redundant method).

| Factory | Accepted domain | Own failure payload |
| --- | --- | --- |
| defined() | NonNullable<unknown> \| null | notDefined: { value: undefined } |
| nonNull() | NonNullable<unknown> \| undefined | notNonNull: { value: null } |
| nonNullish() | NonNullable<unknown> | notNonNullish: { value: null \| undefined } |

Compare explicitly with undefined and null; do not use truthiness or double-equals. Preserve object identity, falsy primitives, and narrower/branded inputs. The names align with finite/integer/empty and the existing string/number/literal factories; no compatibility alias proposed. A statically never success output is legitimate for an impossible predicate. The TS non-nullish domain includes non-nullish primitives and objects, not just objects.

## EN2 — Unify single primitive equality under literal

Recommend revising literal(expected) from fixed ArgumentsDependent to ArgumentsDependent + Dependent and not adding a separate equalTo or isEqualTo. Preserve operation name and notLiteral code, expected primitive domain, parameter tuple and Runtime Object.is semantics. Output: current input intersected with the expected type (any is treated as unknown). Failure: notLiteral: { value: V, expected: E }, where V is the current input; defaults to unknown at the input boundary. Runtime returns the original input on success.

For unknown input and a literal expectation, outputs and failure types match the existing contract. For a narrowed input, e.g. 'draft' | 'published' and a string expectation, retain the input union instead of widening to string. For a branded number input and expected 2, retain the brand & 2. For impossible comparisons, allow configuration and infer never output (and a declared failure), consistently across direct, use and fluent. The legacy expected-argument restriction would need a receiver-dependent manual Fluent override or new Core relationship, and would disagree with direct factory use. The predicate is well-defined for unrelated primitive expectations, so a never result is preferable to a fluent-only rule. TS cannot distinguish positive/negative zero or represent NaN as a literal type; runtime remains authoritative.

Reject nonprimitive expected values and wrong argument count at configuration (TypeError); explicit literal(undefined) remains supported. This makes runtime consistent with the declared contract and avoids treating omitted metadata as configured undefined. No object-reference equality, deep equality, comparator callback or coercion in this primitive schema.

Keeping literal fixed and adding equalTo would avoid the structural compatibility change of EN4, but duplicate essentially the same runtime/Definition concept. The actual narrowing distinction is useful, not a reason by itself to retain both names. An external consumer that explicitly requires Step<unknown,...> currently accepts literal directly; changing it to dependent requires forInput<unknown>() (or the supported composition specialization in EN4). That is an intentional pre-release type-contract change, not a claim of backward compatibility.

## EN3 — Finite primitive alternatives

Propose oneOf(first, ...rest), accepting a statically nonempty tuple of primitive expectations and using Object.is against each. Own notOneOf: { value: V, expectedValues: readonly E[] }, where E is the union of the configured tuple members. Output is the intersection of input with E, same any policy as EN2. No equality index using Set (SameValueZero conflates signed zero). Stop after first match; duplicates allowed; candidate order retained in Definition and error payloads. no empty list at runtime; throw TypeError on empty/nonprimitive arguments. One candidate is allowed; oneOf and literal have distinct failure shapes (alternatives versus a singular expectation).

Use rest arguments rather than retaining caller-owned array. A dynamic tuple can be spread into the factory; each primitive is in the existing shallow-frozen Definition.params. Freeze the implementation's rest array as the failure payload snapshot; Core independently copies the parameter array. This avoids a private normalization adapter like matches. A plain dynamic array needs a nonempty tuple proof. Spreading a sparse array supplies explicit undefined; the adapter has no access to the original sparse structure. No JSON Schema oneOf exclusivity semantics; this is primitive membership (potential future enum projection only where equivalent). NaN, signed zero, symbol, bigint, and undefined do not all have lossless JSON encodings.

## EN4 — Dependent children and default-bound inspection

Current array/object/union contracts only accept fixed Step<unknown,...>. Dependent configured steps already provide forInput<T>(), returning an owned fixed view sharing Definition and runtime. The probe demonstrates a shared specialization helper and mapped shape/branch types can admit unknown-input dependent Steps, preserve types of existing fixed children, preserve errors and reject a minLength child (requires length-bearing input). The helper checks original ownership before calling forInput; a spread clone is rejected rather than implicitly legitimized. Existing parent ownership and mode guards remain required. No new authoring phase, no raw structural callback conversion and no need to change the execution representation.

Recommend implementing shared unknown-input child specialization at the validation composition boundary (array/object/union initially; future validation child consumers reuse it). Accept only branded configured Steps, not arbitrary duck-typed forInput objects; retain original ownership, mode, channel and child role checks. A pipeline with a narrowing step after an initial schema still works as a child via asStep(). The probe uses a structural shape plus runtime ownership as a feasibility demonstration, not the final public child type. Production must retain phantom branding and generic type constraints, maintain error paths/provenance, dense branches and existing never-error inference.

Current public Input/Output/ErrorOf inspect fixed Steps only; e.g. Output of a dependent equality factory is never. Recommend extending these utilities to default-bound dependent steps (at their declared input bound, not an arbitrary actual input). Existing inferred output/error for already fixed Steps remain unchanged; narrower dependent results remain obtainable via forInput<T>(). The type-only probe wraps the existing utilities using the return type of forInput and verifies an unknown-input equality instance as well as length-constrained minLength. Implement using the actual branded dependent contract, not structural recognition of unrelated functions. Verify that broader type utilities do not introduce recursion/scalability regressions or unintended expansion of accepted Core children. This is a typing/validation composition improvement, not a change to Definition execution or general Core authoring protocol.

## Evidence and verification

Run from baseline repository root:

```sh
probe=packages/stepweave/src/equality-probe.unit.test.ts
test ! -e "$probe" || exit 1
trap 'rm -f "$probe"' EXIT
cp design/experiments/equality-narrowing-probe.ts.txt "$probe"
pnpm exec eslint "$probe"
pnpm test:types
pnpm exec vitest run "$probe"
```

Node 24.20.0, TypeScript 6.0.3, Vitest 5.1.1: lint, full source typecheck, and six focused tests passed. Prototype equalTo is a stand-in for the proposed dependent literal; production literal remains unchanged. Evidence includes any/unknown, mixed unions, branded inputs, wide expected type, impossible comparison, direct/fluent/pipeline equality, compile-time rejection of empty and object arguments, 15-by-15 primitive Object.is matrix (NaN, signed zero, symbol identity, infinities, null/undefined, falsy values), independent frozen candidate snapshot, explicit undefined vs omitted configuration, object identity, existing composition via explicit specialization, prototype implicit specialization of mixed fixed/dependent child shapes and branches, rejected narrower child and unowned spread, default-bound type inspection. Runtime authoring uses a local assertion to the declared success parameter after the tested predicate (TypeScript does not prove a general conditional intersection from Object.is); no public Fluent override.

No production API or accepted decision changed. No packed or CI verification of proposed composition/type utility changes claimed. If accepted, implement EN4 with regression/ownership tests before changing literal, then add EN1/EN3 Step units and revise literal, regenerate catalog and docs, verify exact packed consumers, run full check and CI. If preserving fixed-Step compatibility is a stronger priority, retain literal and choose separate dependent equalTo; EN1/EN3 would still benefit from EN4.
