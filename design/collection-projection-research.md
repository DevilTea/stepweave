# Collection projection and native slicing (CPR1–CPR3 accepted 2026-12-11)

Reference: Valchecker 38a7163 toLength, toSize, toArray, toEntries, toKeys,
toValues, toSliced. These seven units have no callback and no declared
operation failure. Separate the remaining callback-oriented transforms
(toFiltered, toMapped, toSorted, toMappedKeys, toMappedValues) because they
introduce contextual callback inference, exception policy and collisions.

## CPR1: measurement projections

`toLength()` and `toSize()` under stepweave/steps accept a typed numeric
length or size capability respectively. Read the property once, not a
computed measurement or validated boundary. Infer the exact property type
from current input, including a literal, bounded tuple or validated length;
preserve the native getter exception convention. No own failures. No shared
Core change or generic property-selector API.

```ts
const count = v.array(v.number())
	.length(3)
	.toLength()
// Output: 3
const size = v.input<ReadonlySet<string>>()
	.toSize()
// Output: number
```

## CPR2: iteration and collection projection

- `toArray()` accepts a typed synchronous Iterable<T>, not just legacy Set.
  Return a fresh mutable T[] using native iterable spread. Map yields
  [K,V] pairs, string yields Unicode iterator elements (code points rather
  than UTF-16 code units), generators are consumed, and infinite iterables
  are not a supported use case.
- `toEntries()`, `toKeys()`, `toValues()` accept readonly Array, Map and Set
  receivers, infer their native entry/key/value types, call the receiver’s
  no-argument entries/keys/values method and consume its iterator using
  spread. Arrays return numeric indices, Set entries return [T,T] and Set
  keys/values return T. Map preserves native insertion order. Outputs are
  new mutable arrays (entries contain native mutable pairs). For unions,
  preserve each possible receiver's output array type. No implicit
  Object.keys/Object.values/Object.entries fallback; object and record
  projection is a distinct contract because TypeScript object types need
  not describe all runtime own keys.
- Native iteration follows native TypeScript collection declarations. Array
  holes are yielded as undefined by iterators, including when a sparse
  number[] is statically typed as number[]; this is the same limitation as
  TypeScript's own iterable spread, not a promise that holes are validated.
  Document this difference from the structural array validator. Do not
  introduce a hidden densification/refinement promise or widen every
  arbitrary Iterable<T> to Iterable<T|undefined>. Compose explicit array
  validation when input data is untrusted.
- These factories hold no source collection in configuration, do not mutate
  it themselves (custom iterators may have side effects), carry no own
  failure codes, and propagate normal iterator/getter exceptions. No
  arbitrary callback or structural overloaded-method dispatch.

## CPR3: native slice

Use `slice(start?, end?)` rather than legacy toSliced, following split and
trim naming. Accept typed string and readonly array inputs and numeric
optional parameters; preserve native slice behavior (negative bounds,
fractions, infinities, NaN, omission and sparse array holes). Infer string
or element-type array, distributing receiver unions. Return a fresh mutable
array according to the native array contract, without changing its source.
Do not claim a specific sliced tuple or substring literal beyond TypeScript's
native declaration. Validate malformed nonnumeric configuration at factory
time; native numeric coercion between integer bounds remains native.
No extra failure codes, custom arbitrary overloaded slice receiver, typed
array/Blob slice overload or new Core API. Additional concrete receiver
families may be investigated separately.

## Evidence

The contract-first experiment in
experiments/collection-projection-types.ts.txt uses seven actual source
factories. TS 6.0.3 compiled under strict, exactOptionalPropertyTypes and
noUncheckedIndexedAccess, and the runtime assertions passed under Node
24/Vitest. It checks numeric literal property read, validated tuple length
3, readonly Map/Set/Array element inference, a heterogeneous receiver union,
arbitrary finite synchronous generator, code point string iteration, negative
slice bounds, sparse-array iteration vs slice, read-once getter and negative
receiver contracts. The dependent implementation requires the same local
success-output cast already used for conditional dependent types; no new
authoring escape API.

Reproduce by copying the file to
packages/stepweave/test/consumers/.projection-probe.mts and compiling with
pnpm exec tsc --ignoreConfig --strict --exactOptionalPropertyTypes
--noUncheckedIndexedAccess --types node --target es2022 --module esnext
--moduleResolution bundler --skipLibCheck --noEmit on that file. For runtime,
replace ../../src/ imports with ./, copy to
packages/stepweave/src/.projection-probe.unit.test.ts, append a Vitest test
registering its top-level assertions and run the focused file. Remove
scratch files afterward.

An additional type assertion demonstrates why unrestricted overloaded
method inference is unsafe: ReturnType<Overloaded['entries']> resolves the
last overload, which can be unrelated to the zero-argument call at runtime.
Prefer the concrete native collection interfaces for projection instead
of trying to implement generic function overload resolution.

## Production integration

CPR1–CPR3 are implemented as seven sync Steps in the steps subpath. Type-only collection projection helpers are shared privately; each runtime factory remains independently tree-shakable. Slice bounds are validated at factory time. Packed consumer contracts cover readonly, union and explicit receiver types, negative contracts, direct Steps and alias registration; seeded native slicing comparisons and sparse-hole, getter and iterator regression cases cover runtime behavior.
