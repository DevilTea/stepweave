# Accepted design decisions

The original authority is [DevilTea Labs Discussion #106](https://github.com/DevilTea/deviltea-labs/discussions/106). This file is the concise current direction at the standalone migration, not a replacement for original evidence or detailed historical proposals. Later accepted decisions take precedence over earlier proposals.

## Architecture

- Stepweave is a general-purpose, extensible typed Result pipeline. Validation and transformation are applications, not the definition of core.
- Step execution modes are explicit; sync pipelines accept only sync Steps; async pipelines may use both. Success, failure and whole-Result channels are explicit. Failures are typed values, distinct from thrown exceptions.
- Named reusable Steps are factory-authored, contract-first with phased type-state guidance, explicit declared own failure codes and descriptions. Configured steps are immutable framework-owned objects with structural metadata and Result-to-Result runtime references; factory identity is distinct from configured Definition identity.
- Direct factory registration; infer fixed, input-dependent and supported argument-dependent signatures. Authors may supply trusted type-only Fluent overrides for complex generics/overloads; native registry entries and use(factory(...args)) remain available. No separate fromFactory, Emit or mandatory alternate signature DSL.
- Composition uses declared child roles and shared execution primitives; own/child/forward/project policy and failure origin remain distinct. Validation projects typed own failures and nested child errors into issue paths and provenance; Standard Schema is an adapter.
- Definition-derived execution; in-process runtime association is private, not executable serialized data. Foreign runtime objects are rejected at ownership boundaries; explicit callback bridging is possible. Original implementation-source inspection is diagnostic only. JSON Schema, JIT, general analysis and configuration-free FactoryDescriptor remain future work, not guaranteed features.

References: [Topic 25](https://github.com/DevilTea/deviltea-labs/discussions/106#discussioncomment-20197896), [Topic 30](https://github.com/DevilTea/deviltea-labs/discussions/106#discussioncomment-20226596), [Topic 31](https://github.com/DevilTea/deviltea-labs/discussions/106#discussioncomment-20226685), [Topic 32](https://github.com/DevilTea/deviltea-labs/discussions/106#discussioncomment-20228858), [Topic 33](https://github.com/DevilTea/deviltea-labs/discussions/106#discussioncomment-20228996), [Topic 34](https://github.com/DevilTea/deviltea-labs/discussions/106#discussioncomment-20229777).

## Engineering environment (EE1–EE5, ED1–ED5, SC1–SC4)

- Independent public MIT repository, one publishable package with subpaths, private docs workspace. Preserve runtime ownership and selective tree shaking.
- Colocate source, runtime test, executable example and narrative; optional type contracts/benchmarks as appropriate. Shared logic and composition tests have their own boundaries.
- Source-driven inventory generates deterministic static exports and reference/sidebar/catalog. The configured Definition in a tested example is authoritative for own failures and mode; public built declarations provide factory signatures; Markdown adds semantics. Defer configuration-free descriptors until a real consumer needs them.
- Validate source test contracts, types, independently compiled snippets, public built examples, docs, exact tarball, export boundaries/optional peer/runtime ownership/tree shaking. Benchmarks and deeper checks risk-based. Preserve original dependency safety policy and inherited lock resolutions.
- Migrate Valchecker by semantics and shared abstractions, track intentional differences rather than promising one-to-one compatibility.

References: [Topic 35](https://github.com/DevilTea/deviltea-labs/discussions/106#discussioncomment-20231782), [Topic 36](https://github.com/DevilTea/deviltea-labs/discussions/106#discussioncomment-20232840), [Topic 37](https://github.com/DevilTea/deviltea-labs/discussions/106#discussioncomment-20234100).

## Engineering baselines (EB1–EB5; accepted 2026-12-08)

- EB1: collect implementation coverage in CI; no initial numerical gate.
- EB2: progressively use seeded property-based tests for shared invariants alongside examples.
- EB3: enforce correctness and compilability of fixed public type scalability fixtures in CI, record compiler diagnostics without timing thresholds.
- EB4: report minified bundle size and delta for stable public consumer scenarios in CI, preserve existing hard tree-shaking assertions; no initial size threshold.
- EB5: runtime benchmarks run independently from the normal CI gate; keep samples and environment metadata. Defer lazy builder materialization and JIT until justified by measured use cases.

See [engineering baseline](engineering-baseline.md) for measurement evidence and limitations.

## Primitive migration (PM1–PM4; accepted 2026-12-08)

- PM1: add sync, parameterless, unknown-input factories number, bigint, boolean, symbol, never and unknown. The first five declare notNumber, notBigint, notBoolean, notSymbol and neverAccepted respectively, with original-value payloads. Unknown declares no failures. Preserve primitive identity, reject boxed values in type predicates and keep numeric refinements separate.
- PM2: use literal(null) and literal(undefined); defer distinct null/undefined factories and any().
- PM3: preserve the precise own failure type for array children that cannot fail, using the minimal error-generic default of never.
- PM4: author each primitive directly with the existing contract-first validation Factory; no additional typeof abstraction.

See [primitive migration](primitive-migration.md) for evidence and composition behavior.

## Numeric refinements (NR1–NR3; accepted 2026-12-08)

- NR1: add atLeast, atMost, greaterThan, lessThan, finite, integer, safeInteger and isNaN. All are sync and dependent on the current typed input. Range payloads preserve the value and configured bound types; property payloads preserve the value type. Declare notAtLeast, notAtMost, notGreaterThan, notLessThan, notFinite, notInteger, notSafeInteger and notNaN respectively. Native comparison and Number predicate behavior applies, including NaN, infinities and signed zero.
- NR2: ranges require a statically known common numeric kind (number or bigint); same-kind literal unions and branded input remain supported. Use explicit Generic + Dependent authoring and Fluent overrides for ranges, automatically inferred Dependent authoring for number-only properties. Share only private type helpers; no Core API change.
- NR3: defer multipleOf until exact and approximate numerical semantics have been separately researched. Do not silently copy the legacy tolerance.

See [numeric refinement migration](numeric-refinements.md) for design evidence.

## Divisibility (MO1; accepted 2026-12-08)

- Add sync, dependent `multipleOf(divisor)` preserving the original input type and value; require the same statically determined numeric kind as NR2. Declare `notMultipleOf: { value: V, divisor: N }`. Bigint uses exact integer remainder; number uses exact mathematical divisibility of the canonical decimal representations of the runtime numbers (`String(value)` and `String(divisor)`), without tolerance. Preserve signed zero, reject nonfinite input as a normal failure. A zero or nonfinite divisor throws TypeError at configuration; negative nonzero divisors are allowed. Only the configured divisor belongs in Definition params; decimal precomputation is private. No approximate mode, external dependency, Core change, or JSON Schema adapter.

See [divisibility contract research](divisibility-contract.md) for evidence and limitations.

## Measurement refinements (LR1–LR3; accepted 2026-12-09)

- LR1: six synchronous dependent refinements minLength/maxLength/length and minSize/maxSize/size, requiring the corresponding structural numeric property. Preserve original typed input and object identity; use native >=, <= and ===, including NaN, infinities and signed zero, without imposing extra bound policy. Read the property once and report its numerical snapshot with the literal bound and original value. Declare notMinLength/notMaxLength/notLength and notMinSize/notMaxSize/notSize. This deliberately replaces the pre-release tooShort contract.
- LR2: empty(property) and notEmpty(property) require an explicit length or size key; a union key requires both capabilities. Compare the selected observation to zero (=== and > respectively); no hidden key precedence or fallback. Declare notEmpty/notNonEmpty with { value: V, property: K, observed: number }. Keep key in Definition params.
- LR3: keep each contract and factory explicit; share only private measurement capability types. Use ArgumentsDependent + Dependent with inferred fluent types; selected-key implementation has a localized generic key assertion, not a public override. No Core or new public measurement abstraction. Structural JavaScript length is not universally equivalent to JSON Schema string length.

See [measurement refinement research](measurement-refinements.md) for evidence and tradeoffs.

## Membership and text refinements (MR1–MR4; accepted 2026-12-09)

- MR1: synchronous identity refinements includes(expected, position?) and has(expected) delegate to structural function-property capabilities, checking the operand against the receiver contravariantly. Preserve receiver binding, native semantics and omitted argument arity. Fail with notIncludes: { value, expected, position } and notHas: { value, expected }.
- MR2: hasValue(expected) scans finite values(): Iterable<unknown> once using SameValueZero; accept any expected value, preserve identity, and declare notHasValue: { value, expected }. No deep equality or narrowing.
- MR3 (revised): startsWith(prefix, position?) and endsWith(suffix, endPosition?) delegate to native string methods, retain input and argument types, and declare notStartsWith/notEndsWith. matches(pattern: RegExp) accepts a same-realm RegExp and captures source and flags once at configuration. Only the normalized string tuple belongs in Definition.params; privately compile from that snapshot and reset lastIndex to zero per execution. Declare notMatches: { value, source: string, flags: string }; reject invalid pattern configuration with exceptions. No caller RegExp is held or mutated. No direct string overload or general snapshot API.
- MR4: infer fluent signatures from existing dependent contracts; share private search and optional argument type helpers. The normalized matches factory uses a private registered authoring adapter, not a Core API change. Definition params are not universally public factory arguments or portable JSON.

See [membership and text refinement research](membership-text-refinements.md) for evidence and tradeoffs; the revised MR3 supersedes the original string/flags proposal.

## Equality and narrowing (EN1–EN4; accepted 2026-12-09)

- EN1: synchronous dependent defined, nonNull and nonNullish accept unknown input and intersect the current input with the domain excluding undefined, null or both respectively. Treat any as unknown for narrowing. Declare notDefined, notNonNull and notNonNullish with exact rejected-value payloads. Preserve falsy values and identity.
- EN2: literal(expected) becomes a dependent primitive equality predicate, using Object.is and retaining the original value. Output intersects the current input with the expectation; unrelated primitive comparisons may produce never. Keep notLiteral with typed value and expected. Reject wrong arity and nonprimitive configuration; explicit undefined is valid. No separate equalTo.
- EN3: oneOf(first, ...rest) uses Object.is with a nonempty primitive tuple, preserving candidate order, duplicates and signed-zero distinction. Declare notOneOf with typed value and frozen expectedValues snapshot; output intersects current input with the candidate union. Reject invalid configuration.
- EN4: public Input/Output/ErrorOf inspect dependent Steps at their declared input bound. Validation composition accepts branded dependent Steps admitting unknown and specializes once with forInput; check original ownership first. General Core composition still requires its existing Step contracts.

## Direct Pipeline composition (PC1–PC3; accepted 2026-12-09)

- PC1: array/object/union accept configured sync Pipeline and Builder children directly, with unknown input and Issues or never errors. Keep explicit asStep compatibility; no callback form or implicit promotion to async.
- PC2: recognize owned Pipelines and Builders before normalizing once at configuration via asStep. Share the validation child normalization boundary with EN4. Preserve nested Definitions and execution associations; raw outer params need not equal the explicit asStep invocation or be JSON portable. Reject foreign, copied and fabricated objects.
- PC3: infer the whole child then extract default-bound output and distributive cause union. Preserve array's explicit output/error overload and existing Core authoring boundaries.

See [equality narrowing](equality-narrowing.md) and [Pipeline composition](pipeline-composition.md) for design evidence.

## Builder roots (BR1–BR12; accepted 2026-12-09)

- BR1–BR4: `createBuilder(entries?)` accepts a registry directly, defaults to sync, and yields a reusable immutable root rather than an executable Pipeline. No config wrapper or mandatory input call. Registered methods, inline helpers and use can initiate a Pipeline with unknown input.
- BR5–BR7: `register(entries)` returns a new root with the original and additional entries; the original root remains unchanged. Reject duplicate and reserved names at compile time and runtime. Snapshot registry and native entry descriptors, without eagerly configuring factories. Registration is permitted only before selecting async or creating a Pipeline.
- BR8–BR9: `async()` selects async mode on a new root sharing the normalized registry; the original sync root remains reusable. Sync mode exposes only sync methods. Mode selection is unavailable after input or the first step.
- BR10–BR12: optional `input<T = unknown>()` declares a static input type and creates an executable identity Pipeline (no Definition step). Without it, the first Step must accept unknown, with existing dependent, argument-dependent and fluent override inference preserved. A native registry method requiring an explicit Context receiver must use the input route to preserve its original signature; no overload rewriting. All subsequent operations use the existing Pipeline contract and Definition execution, with direct child Pipeline composition retained.

## Tuple composition (TC1–TC5; accepted 2026-12-09)

- TC1: one readonly ordered configuration array of synchronous validation children or explicit spread descriptors `{ spread: child, take: number | 'rest' }`. Ordinary children consume one coordinate and append one output; spreads receive fresh dense slices and append array output elements. Numeric widths are nonnegative safe integers, independent of output length; zero is valid. At most one rest may consume the remaining input anywhere. No prefix/rest/suffix object overload, iterable Pipeline, implicit flattening or backtracking.
- TC2: declare notArray, notLength and notMinLength; check original input shape and length before executing children. Traverse ordered segments with existing fail-fast/collect-all policies, retain independent child policies, snapshot plan and input length, produce fresh dense output. Malformed configuration (including duplicate rest) and non-array success from a spread throw TypeError.
- TC3: rebase numeric first child path coordinates by the original input slice start; preserve other paths and prepend tuple-spread provenance with startIndex/endIndexExclusive relative to the immediate tuple. Keep inner provenance; consumers discriminate kind. Standard Schema remains unchanged.
- TC4: normalize owned children once, use visitIndexed and stable item:N/spread:N Definition roles. Existing raw params remain inspectable but not a portable immutable IR. No Core API change.
- TC5: retain exact literal, fixed and union output types where representable; optional output slots become length alternatives rather than phantom padding, and multiple unbounded output spans widen as required by TypeScript. Sync-only composition, with existing unknown-input child contract.

See [ordered tuple segments](tuple-spread-contract.md) for research and the superseded initial proposal.

## Collection evidence and Record (CE1–CE5; accepted 2026-12-10)

- CE1: success-channel Step authors may declare immutable evidence and supply the corresponding configuration metadata to step(), with namespaced identifiers for shared contracts. Terminal declarations, original-input boundaries and contextual output facts are separate roles. Definition retains configured evidence; composed Step Definitions also summarize their input boundary. The phantom carrier is private. Dependent contracts may read currentEvidence; Fluent overrides may use the optional fourth Next parameter. These are trusted author contracts, not proofs of arbitrary implementation code.
- CE2: a newly established outputFact overrides the incoming fact; preservesOutput retains a compatible incoming fact; absent declarations clear it. A composed Pipeline exports only its independently established fact. Transform/recovery/raw barriers clear output facts; recovery/raw clear original input constraints. Ordinary success steps retain a fixed original input requirement but interrupt later refinement unless the same concrete relation is preserved. Empty nested Pipelines do not change input boundaries. No multi-fact algebra, CaseStep evidence or context-polymorphic nested transfer function.
- CE3: tuple spread take may be omitted when a configured child proves the original numeric width or a clean rest boundary. An explicit take overrides inference. Reject statically definite multiple rest segments and retain runtime configuration checks. Infer exact fixed input width where budget permits, conservatively widen dynamic/large widths. The width is independent of output length, and no backtracking is introduced. This extends TC1 and supersedes TC4's no-Core-change limitation.
- CE4: length preserves identity and native comparisons, refining array length types where sound within the type budget. Array and tuple establish dense output facts; only array preserves original input length. Without dense evidence use a length intersection, not fabricated slots. No new runtime density scan or change to structural length semantics. This refines LR1's static identity contract.
- CE5: record validates key and value children and returns native Record<K,V>. Complete finite output domains require a concrete exhaustive witness, automatically supplied by terminal literal/oneOf if it matches the actual required output domain, otherwise explicit requiredKeys. Open domains require no particular keys. Own enumerable string/symbol input keys, canonical numeric output aliases, fresh normal object, collision rejection, key provenance, deterministic fail-fast/collect-all and missing destination Issues. The witness is captured as canonical Definition metadata; no Partial<Record>, callback form or implicit async. Alternative configuration unions and optional witness overrides are rejected conservatively; runtime cannot reconstruct erased types, so hidden properties or unchecked assertions are outside the static witness guarantee.

See [collection evidence research](collection-evidence-boundaries.md) and [record contract revision](record-contract-revision.md).

## Fluent-only authoring (FA1–FA5; accepted 2026-12-10)

- FA1: createBuilder is the sole public Pipeline authoring entry. Keep Pipeline and PipelineDefinition, named Step factories, and the internal tuple creator for source-level tests. Remove public createPipeline and standalone inline helper exports; inline operations remain fluent methods. Preserve asStep as an advanced Plugin adapter.
- FA2: use accepts owned Pipelines directly and compatible unions of configured Steps/Pipelines. Preserve the existing generic overloads, adding whole-Step inference as a fallback; reject incompatible input or mode branches. Nested Pipeline Definitions and runtime ownership remain intact.
- FA3: Input, Output and ErrorOf accept both configured Steps and Pipelines.
- FA4: rename createStepFactory to defineStepFactory, interfaces to contract, failures to failureDocs, fluent to fluentOverride and done to build. Maintain automatic inference, contract-first phases, declared failure codes and trusted explicit overrides. No compatibility aliases before the first release.
- FA5: Core configured child options accept owned Pipeline children matching the declared Step contract. Normalize to an owned Step at configuration, preserve nested Definition, error policy and mode restrictions. Share ownership at the Core layer rather than introducing a circular runtime dependency.

## Argument-contract authoring (PA1–PA4; accepted 2026-12-10)

- PA1: prefer inferred Factory and Fluent signatures from ArgumentsDependent contracts when the call parameters determine the configured input, output, failure and evidence types. Declare params separately from the broad args carrier when preserving actual object keys and tuple shapes matters. Use private projections where TypeScript requires them.
- PA2: an ArgumentsDependent contract may declare a required readonly argsValid property calculated from its bound args. Both standalone Factory and inferred Fluent calls require a definitely true result after inference; an absent declaration imposes no constraint. False, ambiguous, never and unchecked guard types are rejected. This is a trusted static constraint, not a runtime proof or Definition field. Runtime configuration checks remain independent. The implementation function still accepts the declared params domain.
- PA3: Dependent and ArgumentsDependent are independent dimensions, not mutually exclusive levels. Keep Generic, Bound, Configured and the trusted fluentOverride escape hatch for explicit generics, custom overloads and contracts that cannot be expressed conveniently or precisely through inferred arguments. Migrate only when existing inference, configuration constraints, failure precision and evidence survive. Preserve array's explicit output/error overload and retain Set's conditional failure override pending separate evidence. This revises NR2's authoring choice without changing numeric semantics.
- PA4: preserve the existing contract-first authoring phases, initializer semantics, failure code declarations, Factory-only steps and Definition/runtime ownership. No Emit or new authoring DSL.

## Text transforms (TT1–TT3; accepted 2026-12-10)

- TT1: add sync string-input, no-own-failure transformations toLowercase, trimStart, trimEnd, normalize(form?) and split(separator, limit?) under the steps subpath. Keep existing trim and toUppercase names and string output contracts. Preserve native locale-independent case conversion, ECMAScript whitespace and Unicode normalization behavior. The normalization form is positional, defaults to NFC, and invalid configuration throws TypeError.
- TT2: split requires a string or same-realm RegExp separator and optional numeric limit. Use native string splitting and numeric limit semantics, including empty separators, zero and negative limits. Infer `string[]` for string separators, `(string | undefined)[]` for RegExp or mixed separator types because unmatched capture groups produce actual undefined elements. Do not accept arbitrary custom Symbol.split implementations.
- TT3: snapshot RegExp source and flags at configuration, freeze the plain snapshot, privately compile native RegExp, and preserve the normalized snapshot in Definition params. No caller RegExp object/state is kept. A private operation-identity adapter maps the public argument-dependent contract to normalized configuration; no new public Core API or Fluent override. Invalid configuration throws; no runtime proof or synthetic Result failure.

## Date validation (DT1–DT3; accepted 2026-12-10)

- DT1: date is a sync unknown-input validation factory that requires a genuine Date internal slot and valid time value. Use native Date.prototype.getTime, accepting cross-realm Dates and subclasses and rejecting prototype lookalikes and proxies. Declare notDate with the original unknown value, and invalidDate with the original Date. Preserve identity and do not imply immutability, parsing, prototype integrity or future validity.
- DT2: after(bound) and before(bound) are sync dependent Date refinements with strict native time comparisons; equality and invalid or unbranded actual input fail. Preserve the input value and exact subtype, and declare notAfter and notBefore respectively. No inclusive variants, timezone conversion or implicit coercion.
- DT3: require a genuine and valid Date bound at configuration; invalid bound throws TypeError. Capture numeric epoch milliseconds once, storing the boundTime number in Definition params and failure payload alongside the original input. Ignore overridden getTime methods and avoid retaining the caller's mutable bound. Use a private registered normalized adapter as in matches, with no public Core change or explicit Fluent override.

## Instance and platform validation (IO1–IO3; accepted 2026-12-10)

- IO1: instance(expected) is a sync unknown-input factory using native instanceof against a typed concrete or abstract constructor. Preserve the original value and declare notInstance with the value and exact constructor reference. Use InstanceType for ordinary constructors, the target type of a statically visible Symbol.hasInstance type predicate, and unknown for a visible non-predicate hook. Native realm/prototype semantics and hook exceptions apply; dynamic or erased hooks and user-declared predicates remain trusted. Retain executable constructor configuration by reference; no false snapshot or portable IR guarantee.
- IO2: blob and file are sync unknown-input factories using the platform Blob.prototype.size and File.prototype.name getters respectively as runtime brand checks. Preserve identity, declare notBlob/notFile with the original value, and return failure if the platform global or getter is missing or rejects the input. File is accepted by Blob validation; plain Blob is not accepted by File validation. Proxy and realm behavior is platform-dependent, not a universal internal-slot guarantee.
- IO3: infer ambient Blob and File instance types through globalThis, falling back to unknown when the corresponding ambient type is absent. Do not impose DOM or Node ambient dependencies on unrelated validation consumers. Verify exact packed declarations with bare ES, DOM-only, and Node-only type configurations. No new Core API or Fluent override.

## JSON parsing and serialization (J1–J3; accepted 2026-12-10)

- J1: json() validates native JSON syntax on string input and preserves the input subtype, including whitespace. Declare invalidJSON with the original input and caught error.
- J2: parseJSON() uses native JSON.parse without a reviver, returning exported recursive JSONValue; no unchecked generic output. Preserve native numeric precision, overflow and duplicate member semantics; declare invalidJSON with the original input and caught error.
- J3: stringifyJSON() uses native JSON.stringify with no replacer or indentation. Retain native omissions, coercions, toJSON and Raw JSON support where available. Declare unserializable for undefined output and serializationFailed for exceptions, retaining the original input and caught error when applicable. All three factories use the validation adapter so failures project into structural paths. No custom Raw JSON emulation; strict serialization remains separate research, including native replacer and feature-detected isRawJSON.

## Primitive conversion (PCV1–PCV4; accepted 2026-12-10)

- PCV1: toNumber, toBigint, toBoolean and toString use native coercion, accept unknown, and allow already-target-typed inputs. Fallible conversions project conversionFailed with original input and caught error; toBoolean has no own failures. toString(radix) accepts only number or bigint, uses native numeric intrinsics, and throws at configuration for a radix outside integer 2..36. A dynamic argument tuple that may include a radix requires numeric input; no unchecked literal output inference.
- PCV2: toDate accepts string or number, returns native Date including Invalid Date, and has no own failures on its supported primitive input. Compose date for genuine valid Date. No implicit calendar, timezone or parsing-policy guarantee.
- PCV3: parseNumber/parseBigint accept string, reject blank text, and use native Number/BigInt grammar; parseNumber requires finite output. parseBoolean accepts exactly true/false text. All project invalidNumberText, invalidBigintText or invalidBooleanText respectively with original input. Template literal grammar remains a separate concern.
- PCV4: toSafeNumber accepts bigint and checks inclusive safe integer bounds, projecting outOfSafeIntegerRange with original value and bigint minimum/maximum. Do not add loose aliases; compose union and parsing. General value mapping remains research.

## Finite value lookup (VL1–VL3; accepted 2026-12-11)

- VL1: lookup(...pairs) is a sync validation factory accepting unknown input and a nonempty sequence of readonly primitive key/output tuples. Return the corresponding primitive, including undefined; arbitrary object targets and fallback arguments are deferred.
- VL2: use Object.is key equality, including distinct signed zeros and equal NaN; duplicate keys, malformed or empty configuration throw TypeError. Copy and freeze pairs before creating Definition, use their values for execution, and project unmappedValue with original input and frozen expectedValues. Repeated output values are allowed.
- VL3: use contextual overlap of input and row key types to infer possible success output, conservatively allowing representational ambiguity and retaining failure. No exhaustiveness promise and no Core API change.

## Template literal grammar (TL1–TL3; accepted 2026-12-11)

- TL1: templateLiteral(parts) is a sync unknown-input validation factory accepting readonly primitive literals (except symbols and nonfinite numbers), explicit frozen templatePart.string/number/bigint/boolean descriptors and nonempty flat alternatives. Empty parts match the empty string. Snapshot the configuration and return the original matching string; declare notTemplateLiteral with original value and rendered template. Reject malformed or sparse configuration. Pipelines, nested alternative arrays and callbacks are not grammar descriptions; compose parts with readonly tuple spread.
- TL2: use TypeScript lexical rules for number and bigint rather than native conversion or parse APIs. Match nonempty delimiters leftmost without backtracking; adjacent open placeholders consume one UTF-16 code unit except the last. Reduce all-string templates without literal text to string.
- TL3: expand flat primitive unions and normalize only at the final template boundary, with no adjacency restriction. Type-only marker and boxed union accumulator avoid premature TS reductions; no runtime marker. Conservatively infer string for widened, union-valued atom or dynamic tuple configuration; narrow against the current input. Cap runtime cross-product expansion at 10,000 reduced-choice members before allocation; reject over-budget configuration. Differential tests against the installed compiler guard lexical compatibility. No runtime compiler dependency or new Core API.

## Object key policies (OP1–OP3; accepted 2026-12-11)

- OP1: keep independent sync object, strictObject and looseObject factories with the existing positional fail-fast or collect-all Policy, unknown-input owned validation children and non-array object boundary. Share shape normalization and declared own-property traversal privately; no implicit async, optional-field syntax, mode overload or Core API change.
- OP2: strictObject rejects all undeclared own string/symbol keys, including non-enumerable keys, and reports a single unexpectedKeys issue with frozen canonical keys and expectedKeys snapshots at the object path. Check extras before declared value reads, returning immediately in fail-fast or aggregating extras first in collect-all. Required keys must be own; output is the same mapped shape as object, with exact own-key rejection guaranteed at runtime only.
- OP3: looseObject validates declared fields and then snapshots undeclared own keys, reads each still-present value once on the original receiver, and copies values as ordinary writable/configurable data properties with original enumerability into a fresh ordinary object. No extra getter reads on declared failure, descriptor/prototype copying, deep copying or inferred inherited properties. Output is the mapped shape intersected with Record<PropertyKey, unknown>; preserve normal exception behavior.

## Discriminator-directed selection (VT1–VT3; accepted 2026-12-11)

- VT1: variant(discriminator, ...pairs) accepts a property key and nonempty readonly primitive tag/owned sync validation child pairs. Snapshot configuration, use Object.is equality and stable numeric-string child roles; reject duplicate tags and malformed configuration. Share the private primitive index with lookup.
- VT2: require a non-array object and an own discriminator, canonicalize the property key, read the tag once for selection and run only the selected child on the original value. Declare notObject, missingKey, invalidDiscriminator with frozen expected tags; preserve paths and annotate selected child failures with variant provenance. Preserve selected output unchanged.
- VT3: infer success from contextual discriminator/tag overlap, conservatively allowing all branches for statically absent properties; retain all child failure types. No implicit tag output, exhaustiveness guarantee or Core API change.

## Independent branch intersection (IT1–IT3; accepted 2026-12-11)

- IT1: intersection(branches, policy?) takes a nonempty dense readonly tuple of owned sync unknown-input validation children. Snapshot branch config; stable numeric-string roles. Run every branch on original input, fail-fast or collect-all child errors with intersection provenance; merge only on full child success.
- IT2: preserve Object.is equal roots; merge distinct compatible plain-object graphs with equal prototype, all own keys and once-read value snapshots. No overriding, mutation, opaque-reference merging or descriptor/prototype copying beyond matching plain prototypes. Freshly materialize the reachable plain graph; preserve compatible aliases/cycles, reject incompatible topology. A single conflictingOutputs failure projects the actual data path, values, stable reason and implicated branch indices. Getter/proxy exceptions propagate.
- IT3: fold per-branch output types, preserving union branches, infer only mandatory tuple prefix for widened tails, and retain conservative child failures. No new Core API.

## Collection projection and native slicing (CPR1–CPR3; accepted 2026-12-11)

- CPR1: toLength/toSize read typed numeric properties once, preserve exact static property type, and propagate native exceptions. No own failures or validation.
- CPR2: toArray spreads finite synchronous iterables; toEntries/toKeys/toValues consume native readonly Array, Map and Set iterators. Return fresh mutable arrays, preserve per-receiver union output types and native sparse iteration semantics. No generic object fallback or arbitrary overloaded receiver dispatch.
- CPR3: slice(start?, end?) accepts strings/readonly arrays and optional numeric bounds, follows native coercion and sparse-hole preservation, and rejects malformed configuration. Infer native string/element-array output without exact slicing arithmetic. No new Core API.

## Contextual callback collection transforms (CCT1–CCT4; accepted 2026-12-11)

- CCT1: use Generic and existing FluentOverride for contextual receiver and callback typing; independent sync factories, explicit direct generics, callback references retained in Definition params. Callable configuration required; reject nonboolean predicates and nonnumeric comparators. Callback/iterator exceptions propagate; mapper Promise results are values, not awaited. No thisArg or implicit async.
- CCT2: filter and mapItems accept typed readonly Arrays/Sets and return mutable collections. Filter preserves type guard inference; native array traversal skips or retains holes respectively. Set snapshots membership before callbacks. MapItems rejects SameValueZero collisions with duplicateTransformedItem at the conflicting source index; only definitely Set receivers allow dedupe, removing failure only when guaranteed. Snapshot plain policy configuration.
- CCT3: mapKeys and mapValues accept typed readonly Maps and snapshot entries before callbacks. Preserve the other component type, reject key collisions with duplicateTransformedKey at [index, 'key'], and omit any collision override. No own failure for mapValues.
- CCT4: toSorted returns a sorted copy of a typed readonly array. Feature-detect native intrinsic; fallback uses dense indexed reads followed by stable native sort, not iterator spread or sparse slice. No own failures.

## Pattern format refinements (PF1–PF3; accepted 2026-12-11)

- PF1: base64 and base64Url are sync dependent refinements preserving exact input string type; require canonical RFC 4648 alphabet, padding (standard) or no padding (URL-safe), and zero terminal pad bits. Empty encoding is valid. Share a private predicate without decoding or runtime dependencies.
- PF2: hex accepts nonempty ASCII hex digits without prefix or even-length requirement; nanoid accepts a nonempty default alphabet of arbitrary length; cuid2 uses lowercase letter-led alphanumeric length 2–32; ulid requires 26 case-insensitive Crockford characters and first digit 0–7. Syntax only; no proof of generation or uniqueness.
- PF3: uuid accepts hyphenated case-insensitive version 1–8 and variant nibble 8/9/a/b plus nil and max; mac accepts six octets with uniform colon or hyphen separator; hostname accepts ASCII DNS host-label syntax, at most 253 excluding optional root dot, 1–63 per label and nonnumeric final label. No DNS, IDNA or address-assignment check. All nine declare independent notX failure codes carrying the original typed string; no Core change.

## Parsed calendar and network formats (PAF1–PAF3; accepted 2026-12-11)

- PAF1: isoDate, isoTime and isoDateTime are sync dependent refinements preserving exact input text/type, using the bounded proleptic Gregorian and clock profile described in [parsed format research](parsed-format-research.md). Accept four-digit years including 0000, optional dot/comma clock fractions, 24:00:00 with all-zero fraction, and local date-time or uppercase Z/signed HH:MM offsets. No leap seconds, instant conversion or full ISO/RFC conformance.
- PAF2: ip(version?) accepts bare IPv4/IPv6 with exact optional 4/6 failure payload; reject invalid configuration, leading-zero IPv4, zones, CIDR, brackets and ports. email uses ASCII dot-atoms, local length 1–64 and total at most 254, sharing hostname rules without root dot. Keep single-label domains; no deliverability guarantee.
- PAF3: url(...protocols) defaults to http/https, validates and normalizes scheme names without colon at configuration with immutable Definition params. Use native URL.parse when available, constructor fallback otherwise; missing platform throws at configuration. Accept native recoverable parseable forms and preserve original text. No safety policy, network requests or ambient DOM dependency. All six declare independent notX codes; no Core change.

## Remaining format contracts (RFM1–RFM4; accepted 2026-12-11)

- RFM1: emoji(mode?) defaults to structural; explicit rgi mode uses native Unicode RGI_Emoji minus Emoji_Component. Preserve exact input and declare notEmoji with effective literal/dynamic mode. Construct regex at configuration; unsupported mode or unavailable regex throws TypeError, no silent fallback. Runtime Unicode data determines acceptance; no full Unicode conformance or rendering guarantee.
- RFM2: jwtFormat validates three-segment JWS compact text only. Require canonical unpadded Base64URL segments, nonempty UTF-8 JSON object header/claims, own nonempty string alg, b64 absent/true, and empty signature exactly for alg none. Reject BOM and invalid UTF-8. Use atob and fatal TextDecoder checked at configuration, no new runtime dependency. Preserve input and declare notJwtFormat; no trust, signature, algorithm or claim verification.
- RFM3: mimeType(...patterns) requires a nonempty positional list of exact type/subtype or type/* patterns, validates and normalizes at configuration. Preserve type-bearing receiver identity and type; read value.type once, compare token-valid essence case-insensitively, ignore parameter tails consistently. Declare notMimeType with original value, actual and frozen normalized expected list. No MIME content or parameter validation.
- RFM4: do not migrate toStrictJSONString as an equivalent built-in. Keep stringifyJSON with native semantics; defer any strict JSON data-model validator until its separate explicit contract is warranted. No strict serialization guarantee or new API.

## Native collections (NC1–NC4; accepted 2026-12-11)

- NC1: native fresh Set and Map outputs with owned synchronous unknown-input children, exact output types and SameValueZero rejection of transformed collisions by default. Reserve Map destinations only after both children succeed.
- NC2: use intrinsic native brand checks and shallow snapshot entries before child execution. Set paths use source index; Map uses source index then key/value. Preserve original coordinates even on child mutation. No exception conversion.
- NC3: reuse private visitIndexed, claim and pair primitives, keep native snapshot and output logic specialized; Record semantics unchanged.
- NC4: only Set allows explicit dedupe; preserve child failures and order; conditional type removes only own collision cause when dedupe is guaranteed. See [native collections](native-collections.md).

## Core capability mappings (CM1–CM3; accepted 2026-12-11)

- CM1: register refine(predicate) and refineAsync(predicate) validation factories. Sync predicate returns boolean or type guard, async awaits boolean/PromiseLike in explicit async mode. True preserves original value and exact input type, sync guard narrows it; false declares predicateFailed with exact input value. Callbacks retained by reference, malformed configuration/nonboolean results throw TypeError, exceptions propagate. Multiple domain failures use contract-first factories, no addIssue side channel or implicit exception handling.
- CM2: map fallback to recover/recoverToResult and async counterparts; recovery output unions with success, old failures removed unless explicitly returned; exceptions propagate. No fallback alias.
- CM3: input<T>() describes static initial input, unknown() widens successful output, explicit TypeScript assertion/any through transform remains an escape hatch. Do not add named any/as Steps.
- CM4: research recursive/lazy Definition graphs separately; no API accepted. See [core mapping review](core-mapping-review.md).

## Recursive references (RR1–RR4; accepted 2026-12-11)

- RR1: recursive is a registered sync composition factory. Its configuration callback receives one owned self reference and builds an owned sync success Step or Pipeline once. Direct and Fluent calls share the same factory. Free references may only compose within their lexical configuration and must not escape as independently executable graphs.
- RR2: require explicit output and error types at the feedback edge. Fluent supplies the current input type; direct recursive<O, E, I = unknown> permits an explicit input type. The body must accept that input and return assignable output and error; nonrecursive descendants infer normally. Do not infer the recursive error from a never-error placeholder.
- RR3: frozen Definition recursive metadata identifies binding and reference with a unique symbol. The binding owns a body child and the reference is a leaf. No build callback in params or circular Definition pointers. Empty own failure inventories do not erase the resolved body's transitive failure inventory. Graph projection, JSON Schema and JIT remain separate work.
- RR4: support synchronous single self bindings only; independent closed bindings may nest or run in async outer pipelines. Framework-owned child and Pipeline execution carry a private context; direct opaque reentry starts independent execution. Reject active-path repeated values under SameValueZero by throwing TypeError, not a Failure. Permit shared sibling aliases without guaranteeing output alias preservation. No arbitrary depth guarantee or implicit async/mutual recursion.

## First-release contract (RC1–RC4; accepted 2026-12-11)

- RC1: ESM only, TypeScript 5.5 floor, Node `^22.22.1 || ^24.11.0`; verify the oldest supported compiler and development compiler. Browser engine smoke results are evidence, not blanket browser version guarantees.
- RC2: first prerelease 0.1.0-rc.0 on npm next; separately verify 0.1.0 for latest. Keep 0.x compatibility expectations explicit.
- RC3: publish the exact verified tarball, with hosted GitHub Actions and narrowly scoped OIDC Trusted Publishing, preferably stage-only with maintainer 2FA approval. First package bootstrap, trust configuration, tags and actual publishing require separate authorization.
- RC4: retain VitePress, generated reference/catalog and GitHub Pages distribution. Keep Pages separate from normal CI; prepare and verify the site before authorized deployment.

Current priority: documentation website, reproducible validator performance and DX comparison (Zod and Valibot are the primary reference points), and non-JIT runtime optimization. See the interpreter-first performance decision below. Prototype evidence does not authorize a new public compilation API.

## Private execution lowering (accepted 2026-12-11)

- Begin with a private typed lowering contract and non-codegen structural execution plan, sharing built-in semantic kernels with the checked interpreter.
- Prepare only trusted configured Steps and closed supported graphs. Unsupported graphs retain the original interpreter without executing or retrying any portion.
- Preserve the interpreter as the public reference. Generated-code tier, public compilation APIs, automatic selection, and changes to the runtime compatibility assumptions remain separate decisions.

## Interpreter-first performance (accepted 2026-12-12)

- Prioritize the ordinary non-JIT interpreter. Valchecker demonstrates that competitive validator performance does not require runtime code generation; use its pinned revision as a non-JIT reference alongside Zod Classic, Zod Mini, Zod Compile and Valibot.
- Improve schema construction and established-schema execution independently, preserving public contracts, failure semantics, ownership, compatibility, and selective imports. Use isolated paired packed benchmarks and the shared six-adapter suite; record regressions, first-use costs and rejected candidates.
- Defer further JIT optimization until the ordinary runtime is reasonably competitive with the non-JIT reference workloads. Evaluate the remaining gaps across representative success/failure, structural and construction fixtures before reconsidering; no numeric parity threshold is yet accepted.
- Preserve prior private lowering and codegen research as evidence, not as the current optimization path. No generated-code tier, public compilation API or automatic JIT selection is authorized by this priority.
