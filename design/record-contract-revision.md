# Record contract revision (CC2 superseding candidate)

Status: research candidate, not a production change. The previous CC2 Partial<Record<K,V>> and null-prototype proposal is rejected. Set/Map research is unaffected. Preserve the native TypeScript Record output and its required-key semantics.
Further research: [Step evidence](terminal-evidence.md) demonstrates automatic finite-domain witnesses from terminal literal/oneOf without duplicate configuration. Both remain candidates pending final API decisions.

## Contract

- Output is exactly Record<K,V>, not Partial. Open domains (string, number, symbol, template-literal index patterns) require no particular property; finite mapped keys require every member; mixed domains require the finite mapped part. Record<never,V> requires no keys; a never key validator rejects all source entries.
- A normal object is returned, consistent with object(). Define own data properties with Object.defineProperty, including __proto__, and never satisfy a required key via inheritance. Input traversal remains own enumerable keys. This is an input validation contract, not an assertion that every structurally assignable TypeScript value passes; extra source keys must be accepted by the configured key validator.
- A missing required destination has missingKey at [requiredKey]. Evaluate the actual key child for every source entry, even in finite cases. Key transforms can populate required output keys from different source keys. Keep collision rules and key provenance from CC1/CC4.
- Fail-fast stops at the first entry failure, otherwise at the first missing required destination. Collect-all appends missing destinations after entry issues in configured required-key order. A key whose value failed was encountered and does not additionally produce a missing-key issue. Only the first fully successful entry reserves a collision destination. Success is possible only after every required destination has been populated.
- JS numeric property names are strings at runtime. Canonicalize numeric output/witness members to String(number), preserve symbols, and deduplicate numeric/string aliases (1 and '1'). Do not coerce arbitrary objects. Raw key input remains a string or symbol: direct number() would reject numeric property names. Numeric source-domain adaptation is a separate API question, not solved by inferring number output (a string->number transform is also valid).

## The information boundary

A Pipeline's output type is erased and its current interface retains no typed exact set of runtime members. A finite output such as 'a'|'b' can originate from a plain oneOf or arbitrary code, whose output type cannot enumerate its members at runtime. Inspecting operation names or evaluating key functions speculatively is not sound. Automatic finite domain inference would require an explicit capability with both type-level and runtime evidence propagated through the builder and Step composition; it must be invalidated or refined by subsequent operations. Legacy Valchecker has literalMembers metadata but skips the key pipeline in its finite mode.

Alternative with no Core change: explicitly supply a finite runtime witness at the record boundary. For custom key pipelines this prototype uses requiredKeys, validated at compile time against the required part of the actual output domain; one canonical numeric/string alias is enough. Every witness element must be a single concrete literal or unique symbol; broad arrays, union-valued elements and union-of-tuples cannot prove completeness. Snapshot the witness at configuration and preserve it as configuration data in the Definition. No automatic finite recognition.

```ts
v.record({ key: v.string(), value: v.number() })
// Record<string, number>

v.record({ key: v.oneOf('a', 'b'), value: v.number(), requiredKeys: ['a', 'b'] })
// Record<'a' | 'b', number>

v.record({
	key: v.string()
		.transform(s => s.toLowerCase())
		.oneOf('a', 'b'),
	value: v.number(),
	requiredKeys: ['a', 'b'],
})
// { A: 1, B: 2 } -> { a: 1, b: 2 }; { A: 1 } fails
```

To avoid duplicate declaration in the common finite case, consider a finite tuple shorthand (not tested yet):

```ts
v.record({ key: ['a', 'b'], value: v.number() })
```

It supplies both the exact domain and the exhaustive witness in one place. Numeric literal members compare by canonical property key; unique symbols by identity. This proposal does not change the existing Pipeline semantics. A generic automatic domain-capability mechanism is not proposed as a prerequisite. The shorthand and exact public syntax are not accepted design decisions.

## Evidence

Local TypeScript 6 tests verify required-part detection via a distributive check of whether Record<never,never> is assignable to Record<K,never>. Verified string/number/symbol, finite unions, unique symbols, template patterns, mixed domains, branded string, never, numeric canonical aliases, and negative witness cases. Structural TypeScript assignment permits extra properties in non-fresh objects; the key pipeline may intentionally reject them as validation.

Integrated contract-first factory prototype [record-witness-probe.ts.txt](experiments/record-witness-probe.ts.txt). Same temporary provenance patch as previous research. Reproduce:

```sh
git apply design/experiments/collection-provenance-probe.patch.txt
cp design/experiments/record-witness-probe.ts.txt packages/stepweave/src/record-research.unit.test.ts
pnpm exec eslint packages/stepweave/src/record-research.unit.test.ts
pnpm test:types
pnpm exec vitest run packages/stepweave/src/record-research.unit.test.ts
```

Passed full source typecheck, focused lint, and five runtime test groups; direct and fluent inference, negative witness constraints, transformed finite keys, missing keys, mixed domain, numeric aliases/collision, own __proto__ safety, inherited-key exclusion, witness snapshot, collect-all. Standalone classifier source is in experiments/record-required-type-probe.ts.txt. No full CI, performance, public tarball or numeric-source adapter verification. Factory configuration validation and finite tuple shorthand require further research/implementation. The runtime cannot verify a caller's erased types (including malicious casts or unsound mutation before configuration).

