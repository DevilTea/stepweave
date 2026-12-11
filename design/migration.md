# Migration and roadmap

## Provenance

Imported `packages/stepweave` byte-for-byte from the local DevilTea Labs R3 commit `0286305ccc468e3663bfb4eae82620eac10661e3`, branch `feat/stepweave-r2`. The original commit is not a published remote commit. The initial independent Git commit preserves the snapshot; the following commit adds the verified standalone scaffold. Original project decisions are preserved in [Discussion #106](https://github.com/DevilTea/deviltea-labs/discussions/106). Original Labs branch is retained, not merged or rewritten.

Valchecker is the legacy behavioral reference, not a dependency. Research baseline: `DevilTea/valchecker` main `38a71630495b4a0f23bcc04d501810cfcd9e7b6c`, 115 Step units. Do not assume all legacy steps, names, payloads or semantics map one-to-one.

## Current scope

- R3 core and seven built-in factories retained; pilot `toUppercase` added to exercise the new Step Unit workflow.
- PM1–PM4 add six primitive factories; null and undefined use literal, any is deferred. Array no-failure child inference is corrected. See [primitive migration](primitive-migration.md).
- NR1–NR3 add eight numeric refinements. MO1 adds exact multipleOf; see [numeric refinement migration](numeric-refinements.md) and [divisibility contract research](divisibility-contract.md).
- LR1–LR3 add seven measurement factories and replace the existing minLength failure contract; see [measurement refinement research](measurement-refinements.md).
- MR1–MR4 add six membership/text refinements, including normalized RegExp metadata; see [membership and text refinement research](membership-text-refinements.md).
- EN1–EN4 add defined, nonNull, nonNullish and oneOf, revise literal narrowing and default-bound type inspection; PC1–PC3 admit configured Pipelines and dependent Steps directly as validation children. See [equality narrowing](equality-narrowing.md) and [Pipeline composition](pipeline-composition.md).
- BR1–BR12 introduce immutable reusable Builder roots, scoped registry extension, explicit async selection and optional input. See [Builder root decisions](decisions.md#builder-roots-br1br12-accepted-2026-12-09).
- TC1–TC5 add tuple with ordered fixed/rest spread composition, projected failures and exact variadic inference where representable. See [tuple decisions](decisions.md#tuple-composition-tc1tc5-accepted-2026-12-09).
- CE1–CE5 integrate contextual Step evidence, inferred Tuple input boundaries, dense array length refinement and native Record validation with finite witnesses. See [collection evidence decisions](decisions.md#collection-evidence-and-record-ce1ce5-accepted-2026-12-10).
- FA1–FA5 converge on Fluent-only Pipeline authoring, direct Pipeline use and child composition, Pipeline type helpers, and renamed contract-first Plugin phases.
- PA1–PA4 infer Factory and Fluent signatures from argument contracts where possible, sharing a type-only post-inference argsValid constraint; migrate five numeric and five collection factories, retaining explicit overload and conditional-Set escapes.
- TT1–TT3 migrate five text transforms under steps, with native semantics, normalized RegExp split metadata and precise unmatched-capture output.
- DT1–DT3 migrate native Date validation and strict date comparisons with epoch snapshots and exact dependent subtype inference.
- IO1–IO3 migrate instance, blob and file validation, including custom instanceof type predicates and ambient-independent platform declarations.
- J1–J3 migrate JSON text validation, parsing and native serialization, preserving structural issue paths; strict serialization is deferred.
- PCV1–PCV4 migrate nine primitive conversion/parsing Steps; no new Core API.
- VL1–VL3 replace boolean-only mapping with finite primitive lookup and contextual output inference.
- TL1–TL3 migrate templateLiteral with explicit lexical descriptors, flat TypeScript expansion, immutable grammar and compiler differential checks.
- OP1–OP3 migrate strictObject and looseObject, sharing declared-field traversal with object and defining all-own-key rejection and shallow value preservation.
- VT1–VT3 migrate variant with primitive tag dispatch, contextual output inference and explicit branch provenance. Reuse lookup’s private primitive index.
- IT1–IT3 migrate intersection with independent child execution, graph-safe plain-object merge, explicit provenance and per-branch output intersection.
- CPR1–CPR3 migrate seven callback-free measurement and collection projections and native slicing; preserve native type and runtime conventions.
- CCT1–CCT4 migrate five contextual callback collection transforms; retain explicit sync contracts, type guard narrowing, conditional Set collision failures and native sorted copy.
- PF1–PF3 migrate nine dependent pattern-format refinements, canonical Base64 and explicit identifier/hostname profiles.
- PAF1–PAF3 migrate six parsed calendar/network refinements, shared calendar/hostname rules and feature-detected native URL parsing.
- RFM1–RFM3 migrate remaining emoji, JWT format and MIME essence refinements; RFM4 intentionally defers legacy strict JSON rather than claiming equivalence. First built-in migration pass complete.
- NC1–NC4 accepted; native Set/Map merged through PR #11. CM1–CM3 add refine and refineAsync, map fallback/any/as to existing mechanisms; 105 factories, 113/115 covered or mapped legacy units, one intentionally deferred (strict JSON), one remaining recursive generic contract (CM4 research).
- RR1–RR4 map generic to explicit synchronous recursive binding; 106 factories and 114/115 legacy units covered or mapped. Strict JSON remains intentionally deferred. See [recursive reference research](recursive-reference-research.md).
- Standalone Workspace, generated reference and catalog, verified example/packed consumer workflow.
- Dependency configuration preserves minimum release age, trust no-downgrade and inherited resolutions; initial fresh resolution was blocked by a docsearch trust downgrade. Do not relax the policy.

## Next milestones

1. Engineering baseline checks (EB1–EB5) implemented; numerical gates remain deferred. Continue improving composition and guide tests as migration reveals gaps.
2. [Initial Valchecker inventory](valchecker-inventory.md) accounts for all 115 units. Audit existing semantics, expected failures, edge cases and deliberate changes per group; migrate representative groups by common abstractions. Avoid copying legacy helpers that are already core operations.
3. Expand built-ins and authoring catalogue, verify at scale. Define analysis contracts for JSON Schema/AI/JIT when actual use cases warrant.
4. [Release readiness research](release-readiness.md) and first npm publication are separate decisions; no npm release, GitHub Pages deployment or trusted-publishing setup authorized by migration alone.
