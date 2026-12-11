# Callback collection transforms (CCT1–CCT4 accepted 2026-12-11)

Reference: Valchecker 38a7163 toFiltered, toMapped, toSorted, toMappedKeys,
toMappedValues. Legacy Array/Set callbacks include the item, index and
original receiver; Map callbacks also receive the other entry component.
Legacy converts thrown callbacks into operation issues and rejects mapped
Set/Map collisions. Stepweave has a different exception policy and an
accepted opt-in dedupe policy for Set transformations.

## CCT1 — Fluent contextual authoring, explicit synchronous contracts

Use independent sync factories with a contextually typed Fluent signature.
Generic contracts plus existing FluentOverride bind input receiver and callback
output; no new Core inference system. Name operations filter, mapItems,
mapKeys, mapValues and toSorted (native names where unambiguous; mapItems
avoids collision with the existing Map structure validator). Array/Set callbacks
receive (item, index, originalReceiver), Map key callbacks receive
(key, value, index, originalReceiver), Map value callbacks receive
(value, key, index, originalReceiver). Preserve readonly/mutable receiver
typing. Standalone factories can supply explicit receiver/output type
parameters when contextual inference is unavailable; do not assert that
standalone callbacks infer the preceding Pipeline automatically.

Configuration requires callable functions; no thisArg, callback options
other than Set dedupe, implicit async promotion, or callback-to-Pipeline bridge.
Keep the input callback in Definition.params as with inline transform
(the callable and its captured environment are not executable JSON); snapshot
plain policy configuration. Callback and native getter/iterator/comparator
exceptions propagate unchanged, following existing transform and native
projection conventions; do not turn arbitrary programmer exceptions into
validation failures. Mapper returns are values even when Promise objects,
like synchronous transform. Predicate and comparator contracts require
boolean/type predicate and number respectively, preventing accidental
Promise-valued filtering/sorting at type-check time; reject nonboolean or
nonnumeric callback results as TypeError for untyped callers (NaN and
infinity remain valid numeric sort comparison results). No asynchronous
collection variants in this group.

## CCT2 — filter and mapItems

- filter(predicate) supports readonly arrays and sets, preserves kind and
  type guard inference, including compiler-inferred predicates. Returns fresh
  mutable Array or Set, with no own failure inventory. Array traversal follows
  native filter (skips holes, uses native mutation/length rules). Set traversal
  snapshots membership in insertion order before invoking callbacks. Newly
  filtered Set retains existing native uniqueness.
- mapItems(mapper, options?) supports the same receivers, preserves kind, and
  uses native Array.map (retains holes), or snapshot Set traversal. Map result
  values are not awaited. Default Set duplicate rejection uses
  duplicateTransformedItem with the original source and first/second source
  item, mapped item and source indices, projected at the duplicate item's
  index. Only definitely Set receivers accept { onDuplicate: 'dedupe' },
  matching set; a receiver union that could be an array cannot opt in.
  Type-level error inventory excludes duplicate failure for arrays or
  definitely dedupe Set configuration, but retains it for an ambiguous
  reject/dedupe policy or an Array/Set union. Runtime Definition can declare
  the factory's full possible failure inventory, as in the existing Set
  contract. Native SameValueZero uniqueness (NaN, signed zero, reference
  identity), first occurrence wins on dedupe, no implicit collision loss.
  MapItems belongs to the validation subpath because Set duplicate failure
  needs validation issue paths; filter belongs to steps.

## CCT3 — mapKeys and mapValues

Accept typed readonly Maps; snapshot entries before callbacks and retain
insertion order. mapKeys changes keys only and mapValues values only; infer
callback output and preserve the other type, including unions of receiver
output types. mapKeys always rejects duplicate transformed keys under
SameValueZero, with duplicateTransformedKey and the original input,
first/conflicting source keys, transformed key/indexes and path [index, 'key'].
No overwrite/dedupe mode for Map keys. mapValues has no own failures.
mapKeys belongs to validation; mapValues belongs to steps. These are callback
projections over typed receivers, not replacements for map's structural
unknown-input child validation.

## CCT4 — toSorted

toSorted(compare?) is a sync Step for readonly arrays. Infer item types from
the current receiver, return a fresh mutable array without mutating original.
Preserve native toSorted behavior, including stable sorting, default string
ordering, sparse holes becoming undefined and index-ordered reads independent
of a custom iterator. Feature-detect the native intrinsic; when not available,
make a dense indexed copy and use native sort. Do not use iterable spread or
slice().sort() as an equivalent fallback: the former may use overridden
iterators, the latter preserves holes. No own failures; callback exceptions
and malformed configuration behavior follow CCT1.

## Evidence and limitations

The five source factory prototypes in
experiments/callback-collection-types.ts.txt compiled under TS 6.0.3
strict, exactOptionalPropertyTypes and noUncheckedIndexedAccess; runtime
assertions passed. Tests cover contextual callback arguments and return
types, inferred predicate narrowing on arrays/sets, precise conditional
duplicate failure types (Array, Set, dedupe, dynamic policy and unions),
Map key/value preservation, Map union outputs, rejected Promise predicates
and comparators, direct annotated factory, Promise-valued mappings,
snapshot membership despite callback mutation, propagated callback exceptions,
and sparse sort densification. A generic method overload nested in an
interface cannot reference polymorphic this directly: use a reusable method
type parameterized by the FluentOverride. For conditional failures choose
array-first static classification, matching Array.isArray runtime, because
a bounded generic may structurally intersect array and Set types.

The prototype is research only: it simplifies option normalization, callback
result runtime validation, collision path projection, definition metadata,
and fallback detection. These were remaining implementation tasks at the time of research; see the
accepted decisions and production Step units for current implementation.

The standalone sorting differential
experiments/callback-sort-differential.mjs.txt compared indexed-copy
fallback with native toSorted across 3,000 seeded sparse/dense numeric
arrays including undefined, NaN, signed zero and infinities and default,
ascending and descending comparators; all matched on Node 24. A custom
iterator test also matched. This validates the chosen copy strategy, not
every adversarial comparator or Proxy.

Reproduce the type probe by copying to
packages/stepweave/test/consumers/.callback-probe.mts, compiling with
pnpm exec tsc --ignoreConfig --strict --exactOptionalPropertyTypes
--noUncheckedIndexedAccess --types node --target es2022 --module esnext
--moduleResolution bundler --skipLibCheck --noEmit on that file and removing
it. For runtime replace ../../src/ imports with ./, copy to
packages/stepweave/src/.callback-probe.unit.test.ts, append a Vitest test
registering the top-level assertions, execute the focused file, and remove it.
