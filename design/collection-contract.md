# Collection contracts (CC1–CC5; candidate, not accepted)

CC2 superseded: the user rejected Partial<Record<K,V>> and requested native Record semantics. See [record contract revision](record-contract-revision.md) for the new candidate. This file and its first prototype are historical evidence.
Baseline: Stepweave main bb93ad1; legacy Valchecker set/map/record units at the existing migration baseline. Research only; no public exports or production changes.

## CC1: shared collision rule and public factories

```ts
v.set(v.string())                         // Set<string>
v.map({ key: v.string(), value: v.number() }) // Map<string, number>
v.record({ key: v.string(), value: v.number() }) // Partial<Record<string, number>>
```

Each accepts owned synchronous unknown-input ValidationChild (Step, dependent Step or direct configured Pipeline) and optional positional Policy, default fail-fast. Map and record take key/value configuration objects, consistent with legacy and current compound factories. No callbacks, implicit async or new core API. Infer child output and union of child causes, plus declared own failures. Collision failures carry exact configured transformed output types.

Set/Map detect collisions with native SameValueZero (NaN equals NaN, signed zeros coincide, object identities differ); record canonicalizes numbers with String, preserves strings and symbols, rejects other outputs as an author's contract TypeError (no implicit object coercion). A numeric 1 and string '1' are distinct Map keys but collide in record. Do not silently dedupe/overwrite or introduce collision policy options yet.

Record the first fully successful insertion; for map/record a key whose value failed does not reserve a destination. A duplicate does not replace the original metadata. With collect-all, continue in source order; never return partial output on failure. Own failure inventory:
- set: notSet {value}; duplicateTransformedItem {value: Set<unknown>, firstItem, item, transformedItem: O, firstIndex, index}.
- map: notMap {value}; duplicateTransformedKey {value: Map<unknown,unknown>, firstKey, key, transformedKey: K, firstIndex, index}.
- record: notObject {value}; missingKey {key}; duplicateTransformedKey {value: object, firstKey, key, transformedKey: K, canonicalKey: string|symbol, firstIndex, index}.
Payload source containers are references, not immutable deep snapshots.

## CC2: record is always an open projection

One semantic rule: run the key pipeline for every actual own enumerable source property. Key input is the actual string or symbol, never a number; key output must be PropertyKey. Output is Partial<Record<K,V>> even for finite unions, not an exhaustive Record<K,V>. A key predicate alone does not prove any key exists. A numeric output is stored under its canonical string property key following JS property semantics.

This deliberately changes Valchecker's finite literal-member optimization: the latter switches to a closed exhaustive policy and skips key execution based on hidden member metadata. Required fields belong to object; object currently projects and omits extras, not strict/exhaustive-key rejection. Any explicit exhaustive record mode or strict object is a separate decision. No metadata discovery via operation names, no type-dependent hidden runtime mode.

Accept non-null non-array objects like current object (including class instances, custom prototypes, null prototypes; Date with no enumerable own keys produces an empty record). This is an own-enumerable-property projection, not a plain-object brand check. Propose a fresh null-prototype dictionary output so absent keys such as toString are actually absent, even in a broad index signature. This deliberately differs from ordinary object output: no inherited Object.prototype methods; Object.hasOwn/Object.keys/Object.entries work; TypeScript cannot completely express lack of Object.prototype methods on structural object types. __proto__ remains an own data property, not a prototype mutation. Symbols retained; normal JS property enumeration order applies even when transformed keys are integer-like.

## CC3: traversal and mutation

Set/Map use genuine native internal-slot checks (call intrinsic values/entries; invalid receiver is normal shape failure). Accept cross-realm genuine instances, reject fake prototypes and proxies lacking internal slots; ignore subclass iterator overrides. Shallow snapshot original members/entries before any child runs. Fresh native Set/Map output even with identity child. Snapshot means no mutation-induced infinite traversal and stable source insertion coordinates; O(n) up-front time/space even on an immediate child failure, unlike legacy live traversal. References to member objects are not cloned. No measured performance claim or threshold.

Record snapshots own enumerable string/symbol keys in Reflect.ownKeys order. Values read lazily after the key child, with an own-property check (deleted keys yield missingKey rather than reading inherited properties; new keys ignored). Existing enumerable getters can throw as normal JS exceptions; no arbitrary exception-to-validation conversion. This matches existing object's own-property reading principle; does not promise a deep snapshot or snapshot getter values.

Map and record execute key then value; in fail-fast a failed key skips value, in collect-all run value even if key fails, then collect both failures. Collision check only after both succeed. Within each child preserve its existing policy. Shape failure stops before executing children. The outer policy applies to ordering, not exception handling.

## CC4: failure coordinates and private reuse

Set paths [sourceIndex,...]; Map [sourceIndex,'key'|'value',...]; record value [sourceKey,...], key [sourceKey,...] plus a new record-key provenance frame, including collision, to distinguish the source key location from a value issue without inventing a nonexistent object property. Preserve inner provenance; Standard Schema projection remains path/message only. Stable child Definition roles item or key/value; no core changes. Capture children and policy at configuration; raw Definition params retain existing nested-reference semantics.

Reuse visitIndexed for finite bounds (snapshot arrays or record key list). Two small validation-private abstractions are enough: claim(seen,key,source,index) implements first-success reservation and pair(keyRunner,valueRunner,policy) orchestrates the two child results. Map and record share pair; all three share claim. Native materialization, canonicalization and failure constructors remain specialized to the domain's contract. Avoid a new generic public visitor or shared collection factory. The legacy code's duplicated sync/async hot path and identity fast path do not carry automatically; measure later against accepted semantics if a performance target warrants it.

## CC5: evidence and boundaries

Prototype: [collection-probe.ts.txt](experiments/collection-probe.ts.txt), [collection-provenance-probe.patch.txt](experiments/collection-provenance-probe.patch.txt). Reproduce on clean bb93ad1:

```sh
git apply design/experiments/collection-provenance-probe.patch.txt
cp design/experiments/collection-probe.ts.txt packages/stepweave/src/collection-research.unit.test.ts
pnpm exec eslint packages/stepweave/src/collection-research.unit.test.ts
pnpm test:types
pnpm exec vitest run packages/stepweave/src/collection-research.unit.test.ts
```

Verified full source TypeScript check, focused ESLint and five runtime test groups. Checks cover fluent/direct inferred outputs, literal collision payloads, negative child constraints, native equality including NaN/signed zero/object identity, cross-realm genuine collections/fake prototypes, collision first-success ownership, fail-fast/collect-all and coordinates, record finite partial keys, numeric/string collision, key provenance, null-prototype dictionary, own enumerable symbols, inherited/hidden exclusion, source mutation and missing-key detection, invalid key without coercion.

Probe does not implement exhaustive factory configuration checks, property-based testing, public packed compatibility or full CI. No production change or public contract acceptance implied. Snapshot performance and strict/exhaustive object modes remain separate work.
