# Valchecker migration inventory (initial classification)

Status: initial inventory only. The exact inventory was verified against 115 Step Unit implementations at [Valchecker 38a7163](https://github.com/DevilTea/valchecker/tree/38a71630495b4a0f23bcc04d501810cfcd9e7b6c/packages/internal/src/steps). Group labels derive from the legacy Step documentation metadata. The mappings and migration order below are research candidates, not approved public contracts or claims of behavioral equivalence. Detailed source/tests/failure payload audit remains per group.
Update: PM1–PM4 are accepted and implemented locally; see [primitive migration](primitive-migration.md). The tables below preserve the original 115-unit classification, not the current remaining count.
NR1–NR3 migrate eight numeric refinement units; MO1 migrates the ninth, multipleOf, with intentional exact canonical decimal semantics. See [numeric refinement migration](numeric-refinements.md) and [divisibility contract research](divisibility-contract.md).
LR1–LR3 migrate seven additional measurement units and revise the existing minLength contract; see [measurement refinement research](measurement-refinements.md).

## Existing concepts (8)

| Legacy Step | Stepweave candidate |
| --- | --- |
| `string` | `string` |
| `literal` | `literal` |
| `array` | `array` |
| `object` | `object` |
| `union` | `union` |
| `isLengthAtLeast` | `minLength` |
| `toTrimmed` | `trim` |
| `toUppercase` | `toUppercase` |

## Core capability mappings (5)

| Legacy Step | Existing capability / proposed mapping |
| --- | --- |
| `check` | transformToResult / validation factory (type guards and callback semantics need review) |
| `transform` | transform / transformAsync and Result-returning variants |
| `fallback` | recover / recoverToResult (legacy fatal internal issues differ from Stepweave Result failures) |
| `use` | builder.use / pipeline.asStep |
| `toAsync` | explicit async pipeline mode |

## Type-level / recursion decisions (4)

| Legacy Step | Research question |
| --- | --- |
| `any` | `input<any>()` vs an explicit identity Step |
| `unknown` | `input<unknown>()` vs an explicit identity Step |
| `as` | type-only assertion; decide whether to offer a dedicated escape hatch |
| `generic` | lazy / recursive schemas; ownership, recursion and explicit execution mode require design |

## Remaining built-in candidates (98)

| Legacy category / section | Count | Legacy Step names | Main migration concern |
| --- | ---: | --- | --- |
| formats/parsed | 8 | `isEmail`, `isEmoji`, `isIp`, `isIsoDate`, `isIsoDateTime`, `isIsoTime`, `isJwt`, `isUrl` | All migrated (PAF1–PAF3, RFM1–RFM2); jwtFormat is syntax-only. |
| formats/pattern | 9 | `isBase64`, `isBase64Url`, `isCuid2`, `isHex`, `isHostname`, `isMac`, `isNanoid`, `isUlid`, `isUuid` | All migrated (PF1–PF3); canonical Base64, independent format profiles and typed original value. |
| primitives/date | 3 | `date`, `isAfter`, `isBefore` | Valid Date boundary and strict comparison; invalid bounds need policy. |
| primitives/equality-and-narrowing | 5 | `isDefined`, `isEqualTo`, `isNonNull`, `isNonNullish`, `isOneOf` | Input-dependent narrowing, literal unions, Object.is. |
| primitives/initial | 7 | `bigint`, `boolean`, `never`, `null`, `number`, `symbol`, `undefined` | Contract-first predicates; preserve JavaScript type distinctions. |
| primitives/json | 1 | `json` | JSON parse acceptance without transformation. |
| primitives/length-and-inclusion | 8 | `isEmpty`, `isEndingWith`, `isIncluding`, `isLengthAtMost`, `isLengthExactly`, `isMatching`, `isNotEmpty`, `isStartingWith` | Observed property snapshot and receiver-dependent semantics. |
| primitives/loose | 3 | `looseBigint`, `looseBoolean`, `looseNumber` | Explicit coercion policy and parser behavior; not native conversion. |
| primitives/numeric | 9 | `isAtLeast`, `isAtMost`, `isFinite`, `isGreaterThan`, `isInteger`, `isLessThan`, `isMultipleOf`, `isNaN`, `isSafeInteger` | Preserve current input type; number/bigint compatibility, NaN and tolerance. |
| primitives/template-literal | 1 | `templateLiteral` | TypeScript template checker semantics and runtime matching. |
| structures/collections | 4 | `map`, `record`, `set`, `tuple` | Traversal, uniqueness, missing positions, record key domains; sync/async. |
| structures/composition | 2 | `intersection`, `variant` | Both migrated (VT1–VT3, IT1–IT3). |
| structures/instances | 3 | `blob`, `file`, `instance` | Feature-detected globals and constructor checks. |
| structures/media-type | 1 | `isMimeType` | Migrated as mimeType (RFM3): essence matching and normalized patterns. |
| structures/objects | 2 | `looseObject`, `strictObject` | Own-key traversal; unknown property policy and data path. |
| structures/size-and-membership | 5 | `isIncludingKey`, `isIncludingValue`, `isSizeAtLeast`, `isSizeAtMost`, `isSizeExactly` | Member/size semantics; Map equality, getter snapshot. |
| transforms/array | 5 | `toFiltered`, `toLength`, `toMapped`, `toSliced`, `toSorted` | All migrated: toLength/slice (CPR1–CPR3), filter/mapItems/toSorted (CCT1–CCT4). |
| transforms/collection | 7 | `toArray`, `toEntries`, `toKeys`, `toMappedKeys`, `toMappedValues`, `toSize`, `toValues` | All migrated: projections (CPR1–CPR3), mapKeys/mapValues (CCT1–CCT4). |
| transforms/general-conversion | 1 | `toString` | User-defined method invocation and thrown exceptions. |
| transforms/json | 3 | `toJSONString`, `toJSONValue`, `toStrictJSONString` | Native parse/stringify migrated (J1–J3); toStrictJSONString intentionally deferred (RFM4), not equivalent. |
| transforms/primitive-conversion | 6 | `toBigint`, `toBoolean`, `toDate`, `toMappedBoolean`, `toNumber`, `toSafeNumber` | Native coercion vs explicit normalization; exception policy. |
| transforms/string | 5 | `toLowercase`, `toNormalized`, `toSplit`, `toTrimmedEnd`, `toTrimmedStart` | Native string operations and parameter semantics. |

## Known differences, verified from source

- Legacy `isLengthAtLeast` captures the observed length in its failure payload. The initial Stepweave `minLength` reported value and minimum only; LR1 restores the observed length and exact bound type, using the new notMinLength code. Do not infer compatibility from the similar predicate.
- Legacy `array`, `object`, and `union` accept potentially async children and expose a maybe-async operation mode; the current Stepweave built-ins are explicitly sync. Legacy structural options and message handling differ. Do not silently introduce implicit async or copy the old Result representation.
- Legacy `number` accepts every JavaScript number including NaN and infinities; finite/integer checks are separate. Preserve the distinction if this semantic candidate is accepted.
- Legacy `isMultipleOf` has an explicit finite-number tolerance algorithm and separate bigint behavior. It is not a trivial remainder predicate; audit edge cases before implementing.
- Legacy `generic` can defer schema construction at execution time; a configured Stepweave Definition owns its runtime association, so recursion requires a dedicated design review.

- MR1–MR4 replace legacy inclusion dispatch with includes, has and hasValue; add startsWith, endsWith and matches. RegExp configuration is snapshotted to source/flags while preserving literal authoring syntax.

- EN1–EN4 replace isDefined/isNonNull/isNonNullish/isOneOf with defined/nonNull/nonNullish/oneOf; existing literal covers isEqualTo. PC1–PC3 accept owned sync Pipelines and unknown-input dependent Steps directly in structural validation.

## Suggested migration order (not approved yet)

1. Primitive predicates: bigint, boolean, number, null, undefined, symbol, never. Validate the distinction between accepting all numbers and refining finite/safe/integer numbers. Also review literal equality semantics and failure names independently from legacy message IDs.
2. Dependent predicates and pure text transforms: numeric bounds/narrowing, length, inclusion and string operations. Establish how to retain input types and snapshot observed failure payloads; no copied legacy callback helpers.
3. Structural composition: tuple/set/map/record/object variants, intersection/variant. Reuse shared traversal/issue projection only where semantics justify it; explicitly decide async, collision and unknown-key policies.
4. Coercion, callbacks and parsed formats: prioritize observable benefits; preserve explicit exception vs declared failure policy; review platform and standards before implementation.
5. Type-only helpers, recursion and lazy/async composition: separate API decisions; do not migrate automatically.

For each group, record source revision, behavior and edge cases from source and tests, candidate name, success output, own failure codes/payload, child roles, dependent/generic/overload requirements, intentional differences and verification plan. Only accepted contracts become canonical decisions.

- TT1–TT3 migrate the five remaining legacy string transforms: toLowercase, toNormalized → normalize, toSplit → split, toTrimmedEnd → trimEnd and toTrimmedStart → trimStart. RegExp split snapshots configuration and corrects the legacy string[] declaration for unmatched capture groups.

- DT1–DT3 migrate date, isAfter → after and isBefore → before. The genuine Date brand check is independent of realm; invalid bounds are configuration errors rather than permanently failing schemas, and captured bounds are represented by immutable epoch numbers.

- IO1–IO3 migrate instance, blob and file. Preserve native instanceof semantics while conservatively typing visible custom boolean hooks, use platform getters for Blob/File branding, and avoid mandatory DOM or Node ambient types.

- J1–J3 replace legacy json, toJSONValue and toJSONString with json, parseJSON and stringifyJSON; parse returns JSONValue rather than an unchecked generic. Strict serialization remains deferred. Native Raw JSON behavior is retained without a polyfill.

- PCV1–PCV4 replace primitive coercion and loose parsing with native toNumber, toBigint, toBoolean, toString(radix?), toDate, explicit parseNumber, parseBigint, parseBoolean and bigint toSafeNumber. Native Date conversion does not guarantee validity; compose date. Loose aliases are unnecessary with union; mapped boolean deferred to general mapping research.

- VL1–VL3 replace toMappedBoolean with lookup, generalizing primitive input/output pairs and using Object.is equality (signed zeros remain distinct). Duplicate keys are configuration errors; no Core API changes.

- TL1–TL3 replace legacy templateLiteral schema metadata with explicit templatePart descriptors and flat alternatives. Correct the recursive type normalization mismatch, retain adjacent placeholder semantics and conservatively type widened configurations.

- OP1–OP3 migrate strictObject/looseObject with common declared-field validation. Strict checks all own keys rather than enumerable extras; loose snapshots extra values on their original receiver instead of copying accessors and prototypes.
