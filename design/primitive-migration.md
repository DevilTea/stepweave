# Primitive migration: contract research

Status: PM1–PM4 accepted 2026-12-08; research evidence below precedes the implementation. Source: Valchecker at `38a71630495b4a0f23bcc04d501810cfcd9e7b6c`; Stepweave at `61e8622` plus the local engineering baseline changes. Source/test inspection and temporary TypeScript/Vitest probes used Node 24.20.0, pnpm 10.34.4 and the workspace's TypeScript 6/Vitest 5.1.1.

## Accepted first batch

All factories are sync, parameterless, accept unknown input, and participate in the success channel. Failure payloads use the original input reference/value, not a converted value.

| Factory | Runtime predicate / result | Output | Own code |
| --- | --- | --- | --- |
| number | typeof value === 'number' | number | notNumber |
| bigint | typeof value === 'bigint' | bigint | notBigint |
| boolean | typeof value === 'boolean' | boolean | notBoolean |
| symbol | typeof value === 'symbol' | symbol | notSymbol |
| never | always fails when invoked on success | never | neverAccepted |
| unknown | succeeds with unchanged input | unknown | none |

All declared codes above carry `{ value: unknown }`. Existing `string` uses `notText`; keep that established code unchanged. No coercion, boxed primitive acceptance, finite-number restriction or custom-message options. NaN, both infinities, signed zero, fractional and unsafe integer numbers are numbers; refined numeric predicates remain separate. Never is not a throw; earlier failures are forwarded and subsequent success callbacks are skipped. Legacy primitive-specific message codes and message customizations are intentionally not carried over into the new Result representation.

Use direct contract-first declarations and factory callbacks following existing string unit. No generic typeof helper is needed: each unit has one predicate, a distinct output, declared failure inventory and independent documentation. Never/unknown are not typeof predicates.

## Null, undefined, any, unknown

- Legacy null and undefined use strict equality and separate message codes. Current literal(null) / literal(undefined) already have exact outputs, compare identically for these values, and include the expected value as configured Definition params. Recommend not duplicating these factories now; this means using notLiteral with { value, expected }, not legacy-specific codes. A distinct operation or convenience alias can be reconsidered if a concrete consumer requires it.
- Legacy any and unknown have no runtime validation and differ in declared output. A builder input type configures the root input; it does not name a child Step. A no-step builder's asStep() works as a child, with operation 'use'. A named unknown() is useful for unrestricted properties/items, and carries a distinct inspectable operation and no declared failures. Recommend unknown() in the first batch, but defer any() (unrestricted runtime values do not require opting out of static safety).
- The old `null_` and `undefined_` exports were registration plugin names; null cannot be a bare JS binding, so retaining old names as factories would itself be a new API decision.

## Experimental findings

Temporary source-level probes compiled through pnpm test:types and ran via pnpm test:unit primitive-migration-probe. The final probe with the temporary array correction below had 35 exact type assertions (10 primitive output/error checks + 25 additional assertions) and 3 runtime tests. An input matrix of 28 values was exercised against five primitive factories, two literal variants and unknown (224 evaluations), plus composition, recovery, prior failure forwarding, Definition metadata, and Standard Schema adapter checks.

- never() directly and through factory registration produced Result<never, Issues<...>>. array(never()) infers never[] and accepts the empty array; an item fails at its index. object({v: never()}) infers {v: never} and rejects a present field with its path. union([never(), number()]) infers number and maintains both failure causes and branch provenance. A union of only never steps infers never. Recovery restores the declared recovery output. A following success transform remains conservatively typed by its declared output; it is not executed on failure. No reachability redesign is proposed.
- unknown() infers no failure (never), and supports object and union, including unions containing only never-failing children. The Standard Schema adapter accepts the no-failure pipeline. A union with an early unknown branch can still conservatively report later branch causes in its static type; this is consistent with existing compositional accumulation.
- Existing array has an inference gap: array(unknown()) and array(createBuilder({mode:'sync'}).input<unknown>().asStep()) infer Issues<unknown> instead of just Issues<notArray cause>. Explicit array<unknown, never>(child) restores precision. Both initial exact-type assertions failed; replacing them with Issues<unknown> passed, confirming the observed type.
- A temporary change from <O, E> to <O, E = never> in array's contract factory, implementation and fluent override fixed both cases. The direct and registered fluent arrays with ordinary failing children retained exact own/child issue unions; full workspace source typecheck and all three probe tests passed. Explicit two-type-argument calls remain supported. This is a candidate minimal correction, not a committed change; validate public declaration, generated docs and exact packed consumer during implementation.
- No core runtime change was needed by the six candidate factories. Temporary source and array edits were restored after the experiments. These are source-level probes, not a new full package/build/CI validation.

## Implementation plan (historical)

Use normal unit scaffolding, per-unit runtime discriminators and exact failure payload tests, public examples, narrative docs, and type assertions for relevant factory, registration and composed paths. Retain no-failure child regression tests for both factory and fluent array forms (including pre-existing no-step asStep). Test the same declaration with failing children to avoid accidentally erasing child failures. Regenerate the catalog and documentation, build and run pnpm check. No commit/push/release or public API change is implied by this research.

## Implementation verification (2026-12-08)

PM1–PM4 implemented locally. Six Step Units and generated public exports/reference/catalog added; array's three generic signatures now default E to never. No Core runtime change and no new dependency. Source-level primitive and composition tests are retained as regression coverage. Exact installed declarations additionally assert the six registered fluent outputs, own/child array errors and no-step identity child. Packed tree-shaking checks reject unselected primitive failure identifiers and unknown's description.

- Node 24.20.0: full pnpm check passed (55 tests across 27 files, 15 public scalability fixtures, 8 bundle scenarios, lint, 14 checked/executed document examples, documentation build, packed contracts and publint).
- Coverage: statements 95.71%, branches 91.75%, functions 99.35%, lines 95.10%; each new primitive implementation reports 100% on all four metrics. Coverage is not a correctness proof or numerical gate.
- Bundle gzip deltas against the fixed R3 baseline: all six non-export-all-expansion scenarios unchanged; all-validation 4079 to 4333 bytes (+254); all-public 5820 to 6062 bytes (+242).
- Node 22.22.1: the exact same tarball passed runtime-only consumer tests and all 14 examples with optional peer absent/present.
- No commit, push, CI run or npm release for these local changes.
