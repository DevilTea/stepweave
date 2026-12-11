# Discriminator-directed branch selection (VT1–VT3 accepted 2026-12-11)

Reference: Valchecker 38a7163 variant. Legacy takes an object with discriminator
and variants (an object property-key map), reads the own discriminator,
canonicalizes number/string values to the same property key, and runs only
the selected schema. Legacy does not require the selected schema to return
an object or retain the discriminator. Stepweave lookup already supports
Object.is primitive equality via a Map index with a private negative-zero token.

## Accepted contract

```ts
const event = v.variant(
	'type',
	['click', v.object({ type: v.literal('click'), x: v.number() })],
	['keypress', v.object({ type: v.literal('keypress'), key: v.string() })],
)
```

- VT1: a sync factory variant(discriminator, ...pairs) with a property key
  discriminator and nonempty readonly [primitive tag, owned unknown-input
  ValidationChild] pairs. This reuses lookup's variadic mapping syntax and
  equality contract, rather than a JavaScript object mapping that aliases
  1 and "1" and cannot represent boolean/null/undefined tags. Allow every JS
  primitive tag including symbol, NaN and distinct signed zeros. Reject
  duplicate tags, malformed/sparse tuples, invalid discriminator or empty
  configuration. Snapshot each pair and index its configured child by stable
  numeric-string role in Definition. Do not introduce callbacks, optional
  fallback arguments, async promotion or a second overload.
- VT2: require a non-null non-array object and an own discriminator property.
  Canonicalize the discriminator property key (numeric key becomes string),
  not the tag value. Distinguish absent property (missingKey) from present
  undefined (which may select an explicit undefined tag). Read discriminator
  once for selection; run only its selected branch with the original object,
  propagate all of that branch's failures with their existing paths, and
  preserve selected success value unchanged. A child may independently read
  the discriminator again; no object snapshot or getter-stability promise.
  Declare notObject, missingKey and invalidDiscriminator; the latter at the
  canonical discriminator path, payload { value, discriminator, received,
  expected } with frozen expected primitive tag snapshot. Add explicit
  variant provenance { kind: 'variant', discriminator, discriminatorValue,
  branchIndex } to selected child failures (existing branch-provenance model
  in validation adapter), without prepending a synthetic data path.
- VT3: use contextual overlap between a statically known input discriminator
  property type and configured tags to narrow success output, like lookup.
  If the property is not statically declared in any input union member,
  conservatively admit all branches: structural TS types do not prove an own
  property is absent. Retain the union of configured child failures. Output is
  the selected child output; no automatic injection/preservation of a tag
  field or requirement that the child output is an object. For a discriminated
  output union, declare the tag literal in each branch's object shape.
  Do not imply guaranteed success from a matching tag. No Core API change.

## Evidence

Copy `design/experiments/variant-consumer.ts.txt` into
`packages/stepweave/test/consumers/.variant-probe.mts`, compile with
`pnpm exec tsc --ignoreConfig --strict --exactOptionalPropertyTypes --noUncheckedIndexedAccess --types node --target es2022 --module esnext --moduleResolution bundler --skipLibCheck --noEmit packages/stepweave/test/consumers/.variant-probe.mts`
and remove the scratch file. For runtime, replace ../../src/ imports with ./
and copy to packages/stepweave/src/.variant-probe.unit.test.ts, append a Vitest
test registering the top-level assertions, run the focused file and remove it.

The prototype compiled and executed using Node 24 and TS 6.0.3. Verified exact
root and contextual output unions, disjoint success never, conservative
fallback for absent or partly declared static property types, typed expected
tags, nonempty/primitive negative contracts, arbitrary child result, one
selected branch and one dispatch read, missing versus own undefined, number
versus string, boolean, symbol, signed zeros and NaN. A separate generated
200-branch object fixture narrowed kind:199 to exactly { kind: 199 }.
The source-mode combined probe measured 3.24s compiler check time; this is
not comparable to isolated packed scalability fixtures.

The prototype has not implemented snapshot validation or variant provenance.
Production must reuse or extract lookup's Object.is index mechanism without
including unrelated factories in selective bundles, normalize owned children,
preserve immutable tag/role association, and add packed and scale tests.
