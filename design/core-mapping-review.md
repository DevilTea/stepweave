# Core capability mapping review (CM1–CM3 accepted 2026-12-11; CM4 research only)

The initial inventory identified five unresolved legacy contracts after the
built-in migration: check, fallback, any, as, generic. The existing unknown
factory already maps legacy unknown; non-lazy use and explicit async selection
already map use/toAsync. This review resolves four candidates; recursive/lazy
generic needs separate design, not an unchecked type assertion.

## CM1 — Refine by predicate, not arbitrary failure callback

Candidate: validation factories refine(predicate) and refineAsync(predicate).
Use named validation registration, not extra built-in Core methods.
The sync callback returns boolean, and the direct/fluent overload accepts a
TypeScript type guard. True preserves the original value, narrows output if
the guard narrows; false projects statically declared predicateFailed with
exact input value. A regular boolean predicate retains the exact subtype.
Async is explicit (async pipeline only), awaits a boolean/PromiseLike boolean
and preserves input type, since an async TS type predicate is not expressible.
Runtime rejects malformed configuration and nonboolean results with TypeError.
Callback exceptions/rejections propagate, consistent with collection callback
and inline policies. No implicit maybe-async mode, string/void conventions,
narrow token, addIssue side channel, automatic catch, or extra failure types.

The legacy check allowed boolean/string/void, custom Issues, explicit type
narrowing markers and caught callback exceptions. This candidate deliberately
does not copy this overloaded contract. Domain-specific typed failures use
defineValidationStepFactory. Ad hoc opaque Result callbacks can still use
transformToResult; for nesting they must return validation Issues, not arbitrary
error types. Preserve explicit boundary between declarative and opaque failures.

Prototype (experiments/custom-refinement-probe.ts.txt) uses existing Generic and
FluentOverride patterns with no Core change. Verified strict TypeScript 6.0.3
with exactOptionalPropertyTypes and noUncheckedIndexedAccess, inferred
type guard on a contextual union, annotated direct guard, ordinary literal
union preservation, exact error type and rejection of async callbacks on
sync refine and async children in existing sync combinators. Runtime tested
nested array path, success/failure, sync throw, async reject and malformed
return. Production API accepted 2026-12-11.

## CM2 — Fallback maps to recovery, not new Step

Legacy fallback recovered validation/operation issues into current output
and returned original issues plus fallback:failed on callback errors.
Internal legacy issues bypassed it. Stepweave has no equivalent category
of fatal Result Issues: exceptions are outside Result.

- recover(fn) maps known failure to a value; union success output includes
  original success and returned value, no old Result failures.
- recoverToResult(fn) can preserve selected old failures explicitly via
  failure(error), or return new Result failures. Async counterparts require
  explicit async mode.
- Thrown exceptions propagate; do not automatically catch or retain failures.
  Domain-specific recovery with declared failure inventory can be authored
  using defineStepFactory's failure channel (retainFailure when needed).

The current recovery is intentionally more general than legacy fallback
and has no automatic exception-to-issue conversion. Prototype verified
the same-output default, widened recovery output and explicit Result
retention. Do not create a redundant fallback alias.

## CM3 — any, unknown, as

Root input<T>() explicitly selects input type; default unknown. Existing
unknown() is a validation Step with no own failure that deliberately widens
the successful output to unknown. It can be used mid-pipeline or as an
unknown-input owned child. It is not a type guard.

Do not add any() or as<T>() as named Steps. The former erases type safety and
the latter asserts a potentially false type without validation. Explicit
inline transform(value => value as T) / transform<any>(value => value)
remain TypeScript escape hatches, not declarations of validation.
The runtime value need not match asserted output: prototype verified that
a number asserted to string remains a number. These callbacks are visible
as opaque executable Definition params, not false validation metadata.
Do not conflate root input typing with runtime validation or output casting.

## CM4 — Remaining generic/recursive boundary

Direct configured pipeline use is already covered. Legacy generic with a
factory resolves on every execution and uses manually asserted output/issue
types. Its graph cannot be inspected without executing user-authored code.
Do not port it as-is. Separate design must address explicit sync/async mode,
reference ownership and identity, recursive type declaration, graph traversal
and Definition serialization, cycles in the input graph, and runtime
failure/exception semantics. Evaluate eager named references versus lazy
callbacks with explicit metadata. Not accepted or implemented in CM1–CM3.

## Set/Map collection acceptance (NC1–NC3)

PR #11 merged at 649f120 after both CI jobs passed at 09e43be. Its public contract
candidate reserves destination only after both map children succeed,
uses intrinsic native brand checks, SameValueZero collision rejection,
snapshot traversal independent of child mutation, and a fresh output.
Set-only dedupe already accepted (NC4). All three decisions were explicitly accepted 2026-12-11. One remaining
release-hardening gap: Set normalizes/validates malformed policy, whereas
Map/other traversal consumers accept an invalid JS policy as collect-all
via visitIndexed's fallback. Confirmed from the built package: invalid policy produces both child failures for Map, Array and Object, but throws TypeError for Set. Audit configuration validation consistency
across collection/composition factories before release, without changing
the accepted typed policy or data behavior.

Reproduce prototype: copy experiments/custom-refinement-probe.ts.txt to
packages/stepweave/src/internal/custom-refinement-probe.unit.test.ts,
run pnpm exec tsc --ignoreConfig --strict --exactOptionalPropertyTypes
--noUncheckedIndexedAccess --noEmit --target es2022 --module esnext
--moduleResolution bundler --types node
packages/stepweave/src/internal/custom-refinement-probe.unit.test.ts
and pnpm exec vitest run on the same file; remove temporary source afterwards.

Follow-up: the collection-policy inconsistency was corrected at configuration
for Array, Map, Record, Object, StrictObject, LooseObject and Tuple; Set shares
the same validation helper, Intersection already rejects invalid policies.
Regression tests cover direct and fluent calls with malformed JS values.
