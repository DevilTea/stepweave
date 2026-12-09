# Membership and text refinement research

Status: accepted (2026-12-09), with revised MR3 below superseding the original matches(source, flags?) proposal. Baselines: Stepweave main eff9873; Valchecker 38a71630495b4a0f23bcc04d501810cfcd9e7b6c.

## MR1 — Search method capabilities

Legacy isIncluding dispatches at runtime between string.includes(search, position), array.includes(search, fromIndex) and Set.has(search); its options/payload differ by target. isIncludingKey delegates to Map.has; isIncludingValue scans Map.values using SameValueZero. The input-dependent lookup argument is statically checked against the receiver in legacy fluent signatures.

Propose two independent capability-based predicates, rather than a dispatching factory or per-native-type overloads:

| Factory | Input capability | Predicate | Failure |
| --- | --- | --- | --- |
| includes(expected, position?) | includes: (expected: E, position?: number) => boolean | invoke receiver.includes with configured arguments | notIncludes: { value: V, expected: E, position: P } |
| has(expected) | has: (expected: E) => boolean | invoke receiver.has(expected) | notHas: { value: V, expected: E } |

All synchronous dependent identity refinements; preserve original V and configured E and P types. Use a function-property signature rather than bivariant method syntax so all possible search operands must be accepted by the receiver, including a union receiver. Accept any structurally conforming receiver, including readonly arrays, typed arrays, readonly Map/Set, weak collections and custom capability objects. A successful method result is trusted, as with a structural measurement getter. No independent runtime brand detection, coercion or equality policy for custom methods; exceptions propagate. Preserve receiver binding and omitted-vs-explicit-undefined argument arity. Native string position and array fromIndex share a numeric parameter called position, but their negative-offset semantics differ; do not normalize across receivers. Native array includes uses SameValueZero and includes holes as undefined; native Set/Map has use native key equality. See [ECMAScript indexed collections](https://tc39.es/ecma262/multipage/indexed-collections.html#sec-array.prototype.includes), [text processing](https://tc39.es/ecma262/multipage/text-processing.html#sec-string.prototype.includes), and [keyed collections](https://tc39.es/ecma262/multipage/keyed-collections.html#sec-set.prototype.has).

For example, includes(2) is usable with readonly number[] and numeric typed array, but not string. The configured literal 2 is compatible with a number receiver domain; includes(2 as number) is not compatible with a readonly [1,2] tuple (native TypeScript parameter restriction). Unknown and union operands require every possible operand to be accepted. This deliberately follows native TypeScript method parameter restrictions rather than allowing known incompatible searches that will always fail.

A structural input capability removes the need to know receiver type at configuration. One named factory works across those receivers with an inspectable operation, without inventing another overload DSL or changing Core. Meaningful alternative: permit all search values in collection operations (safe to compare, but weak typo detection); reject for includes/has because native method signatures expose a stronger guarantee. Legacy per-type overloads are less composable (readonly/custom receivers and union receiver cases) and require dispatch and parallel failure shapes.

## MR2 — Value iteration

Propose hasValue(expected) on the structural values: () => Iterable<unknown> capability; own failure notHasValue: { value: V, expected: E }. This migrates Map value search, and also works on finite values-capable collections such as arrays and Sets. Iterate once until a SameValueZero match (including NaN and both signed zeros), without materializing a new array; objects compare by identity. Finite iteration is expected; do not impose an arbitrary visit limit or catch iterator exceptions. No mutation, no narrowing, no deep equality. In contrast to has, this is a scan, not the collection's membership index.

Important distinction: the expected parameter intentionally accepts any value, even a statically unrelated value type. The values method produces items, rather than accepting a lookup operand. A direct factory typed with values(): Iterable<E> incorrectly rejects Map<string, number> when E is literal 2 (covariance in the wrong direction). Requiring a map-only capability does not solve this reverse relationship. A stricter manual Fluent override could reject unrelated values but would create a direct-vs-fluent discrepancy. Recommend a uniform permissive lookup for hasValue, because comparison is well-defined for any expected value and a failure is accurate. No new Core abstraction. If uniform native-method argument checking is preferred over supporting value iteration generally, defer hasValue rather than pretend the strict direct contract has been implemented.

## MR3 — Text predicates and regular-expression configuration (original regex proposal superseded below)

| Factory | Input | Predicate | Failure payload in addition to value: V |
| --- | --- | --- | --- |
| startsWith(prefix, position?) | string | native startsWith | notStartsWith: { prefix: S, position: P } |
| endsWith(suffix, endPosition?) | string | native endsWith | notEndsWith: { suffix: S, endPosition: P } |
| matches(source, flags?) | string | private RegExp.test from index zero | notMatches: { source: S, flags: F } |

Preserve literal input, prefix/suffix/source/flags and optional position types. Position optional (native JavaScript semantics; legacy starts/ends accepted no position). No case folding, Unicode normalization or output transformation. Match is a search, not implicitly anchored. A sticky regex starts at zero, global regex searches from zero, each invocation resets lastIndex. Compile once per configuration; validate source and flags as strings (undefined flags allowed), invalid strings throw native SyntaxError; untyped non-string arguments throw TypeError. Keep exactly configured source/flags in Definition and failure payload, not a mutable RegExp. Regex execution cost remains that of native JS; no automatic ReDoS guarantee or sandbox.

### Why not a RegExp literal argument?

Legacy snapshots source and flags, clones the regex, ignores caller lastIndex and resets its clone. Stepweave currently freezes the Definition.params array but preserves the actual argument object references. A cloned private RegExp and raw RegExp parameter therefore describe different states after caller mutation. A raw RegExp serializes as an empty JSON object, which also loses the rule for analysis. A frozen RegExp object would still be the wrong representation, and freezing the caller's object is an unwanted side effect.

The experiment demonstrates this directly: configure with /a/g, then define its exposed source property as b. The Definition reports b while the private compiled rule still matches a. Primitive configuration avoids this without adding a general parameter-normalization API. For convenience the caller can supply regex.source and regex.flags explicitly; regex literal syntax can be revisited if an author-owned snapshot feature is accepted for a concrete broader use case. This is a deliberate DX tradeoff, not a claim that all Definitions are universally serializable. For membership, object arguments intentionally keep identity, and arbitrary object references cannot be assumed portable to JSON.

JSON Schema 2020-12 [pattern](https://json-schema.org/draft/2020-12/json-schema-validation#section-6.3.3) accepts a regex string without a separate flags keyword; direct lowering is conditional on a known string domain and equivalent regex syntax/behavior. Other text and collection predicates likewise require domain-specific equivalence checks (offsets, equality, sparse arrays). JIT must preserve receiver behavior and per-execution regex state, not dispatch on an assumed native receiver.

## MR4 — Authoring implications and proof

ArgumentsDependent + Dependent is sufficient for all six prototypes, including automatic fluent inference. Native function-property capability leverages TypeScript parameter contravariance. The unconfigured argument-family gate must not be bound to unknown (a string includes method does not accept every unknown). Use a private search-type helper:

```ts
type Search<A extends readonly unknown[]> = number extends A['length'] ? never : A[0]
type OptionalSecond<A extends readonly unknown[]> = A extends readonly [unknown] ? undefined : A[1]
```

Unconfigured args is readonly unknown[] (length number); a never search parameter accepts any receiver capability. Configured tuples, including optional or union tuple signatures, have finite length type; the real expected type is checked. The configured implementation needs a local type assertion args[0] as Search<A>, constrained by the tuple. No manual public Fluent override.

Optional argument trap: AtArgs intersects the unconfigured args array with a configured tuple. In the probe, reading this['args'][1] directly for omitted position produced literal 'x' from the first argument (array element indexing behavior), not undefined. The conditional OptionalSecond fixes omitted, explicit undefined, optional tuple and union tuple cases. Implementation uses args[1] as OptionalSecond<A> & (number | undefined), or string | undefined for regex flags. Local assertions convey a relation TS cannot establish for its generic tuple, not acceptance of invalid callers. Share these private helpers in the appropriate validation layer; avoid a generic higher-order factory builder. Potential general authoring helper for optional argument projection remains deferred; no change to the accepted Core contract.

## Reproducible evidence

Run from repository root at the baseline:

```sh
probe=packages/stepweave/src/membership-probe.unit.test.ts
test ! -e "$probe" || exit 1
trap 'rm -f "$probe"' EXIT
cp design/experiments/membership-probe.ts.txt "$probe"
pnpm test:types
pnpm exec vitest run "$probe"
```

Node 24.20.0, TypeScript 6.0.3, Vitest 5.1.1: full source typecheck and three focused tests passed. The fixture contains the six representative factory implementations plus a raw-regex counterexample, not public production exports. It checks literal payloads, readonly/mixed receivers, narrow and incompatible search types, direct/fluent/pipeline negative tests, weak/typed collections, custom receiver arity, optional/union tuples and explicit undefined, NaN/zero/object identity, sparse arrays, negative string vs array offsets, prefix/suffix offsets, regex state reset, sticky behavior, immutable primitive Definition metadata, invalid syntax/types and the mutable raw-regex counterexample. No full bundle/build or cross-version validation claimed for the prototypes.

Implementation adds unit tests per Step, source-derived docs, exact packed consumer type checks and full CI. No existing contract is changed by these additions.

## MR3 accepted revision — Normalize RegExp at authoring time

Follow-up (2026-12-09): the caller should not need to give up RegExp literal syntax merely because Definition metadata must be inspectable. The original proposal above documents the raw-object counterexample; the accepted revision below supersedes its matches(source, flags?) public signature.

- Public factory: matches(pattern: RegExp); preserve primitive string input type V and declare notMatches: { value: V, source: string, flags: string }. A dynamic pattern can use new RegExp(source, flags). No redundant string overload needed initially.
- During factory configuration, read pattern.source and pattern.flags once, hand only those strings to a private configured factory, and compile a private RegExp from the same strings. Caller lastIndex is ignored, caller state is not changed or retained, execution starts at zero each time. Definition.params is the frozen normalized tuple [source, flags], not the raw authoring argument.
- This is semantic snapshotting, not a general deep clone. Public authoring arguments and Definition configuration differ deliberately. Replay by operation requires knowledge of the normalized contract; do not promise that spreading Definition.params into public factories universally reconstructs them.
- Use the existing internal operation identity registration and factoryMode to preserve normal factory registration, ownership checks and automatically inferred fluent type. No public Core API or general deep-clone behavior added. A plain wrapper without registration is rejected by createBuilder. A private adapter may be justified for this authoring use case; defer a general public parameter-normalization phase until more cases motivate it.
- Use the same instanceof RegExp validation as legacy (cross-realm instances are not accepted; structural lookalikes are rejected). Non-string source/flags captured from unusual subclasses throw TypeError; invalid strings fail during native compilation; getter exceptions propagate. Regex source/flags are strings; no literal type inference for native RegExp properties.

The second probe demonstrates the existing framework can support this without Core modifications. It constructs the normalized factory with a fixed two-string contract, and registers a private one-RegExp-argument wrapper under the same operation identity. The wrapper does not retain the input RegExp, and the private runtime receives only the extracted strings. Its public signature is inferred fixed-argument + dependent, so no Fluent override is required.

```sh
probe=packages/stepweave/src/regex-normalization-probe.unit.test.ts
test ! -e "$probe" || exit 1
trap 'rm -f "$probe"' EXIT
cp design/experiments/regex-normalization-probe.ts.txt "$probe"
pnpm test:types
pnpm exec vitest run "$probe"
```

Full source typecheck and one focused runtime test passed on Node 24.20.0 / TS 6.0.3. Verified same operation identity, frozen JSON-readable Definition tuple, caller source/flags mutation does not affect compiled rule or failure, caller lastIndex is untouched, repeated global/sticky execution, direct and fluent result type equality, ordinary pipeline execution, and wrong argument/input rejection. Production export/bundle/packed consumer checks remain implementation work. The revised contract is accepted; the probe is historical research evidence, not the production implementation.
