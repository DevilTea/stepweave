# Step evidence: terminal contracts and tuple spread allocation

Status: research candidate based on commit 25420e1. No production or accepted Core API changes. User suggested a generic pattern in which a composite child must terminate with a particular Step providing the required contract information. Record's native TypeScript semantics remain required; prior witness-only candidate is not yet final.

## EE1: generic typed, configured Step evidence

A Step author may declare an evidence type in the same contract as input/output/failures, and supply a corresponding immutable configured value once at the factory boundary. Evidence is declared rather than inferred from operation strings, raw parameters, run.toString(), or current output type. The experiment uses optional Definition.evidence, an internal type-only symbol, and the last Step's evidence type as an additional covariant generic on Step/Pipeline/Builder. No whole pipeline tuple on fluent Builder. Core does not interpret validation evidence.

For illustration (experimental, not final public authoring syntax):

```ts
interface Example {
	input: unknown
	output: string
	readonly evidence: { readonly kind: 'example-channel', readonly name: 'example' }
}
// same createStepFactory state machine; configured step takes { evidence, execute }
```

Automatically inferred factory, argument-dependent factory, direct use, createPipeline, alias registration, nested asStep and explicit Fluent override can transport evidence. Unknown evidence for an ordinary subsequent operation (including inline transform/recover/handleResult); a newly appended declared Step can introduce new evidence. A reusable prefix's evidence is unaffected by derived pipelines. The author remains responsible for semantic truth (as with the existing success output contract). Runtime reads only configured owned children and snapshots advertised metadata; prototype freezes the outer evidence object and built-in tuple members; no generic deep-copy guarantee. EvidenceKind namespaces/ownership, authoring phase ergonomics, forInput/case/raw/recovery exact policy, and public accessor naming remain open. The prototype conservatively loses typed evidence on dependent forInput. Native custom Builder entry/explicit Fluent override may erase evidence; cannot infer semantics from user code.

## EE2: finite record key domains

```ts
v.record({ key: v.oneOf('a', 'b'), value: v.number() })
v.record({ key: v.string()
	.transform(s => s.toLowerCase())
	.oneOf('a', 'b'), value: v.number() })
```

The final success-channel literal or oneOf provides finite-members evidence; record can get the actual configured members even through a pipeline without inspecting operation names. Output remains Record<K,V>; check missing destination after executing all children. Continue CC1/CC4 collision/provenance behavior and record revision ordinary object output. Open domains need no finite evidence. An explicitly declared requiredKeys remains an escape hatch for arbitrary finite/mixed-output pipelines with no terminal evidence (prior witness checks). No finite tuple shorthand is needed for the demonstrated cases.

A terminal predicate cannot prove completeness merely from its output type. Require a concrete member tuple and agreement between the canonical member set and required part of the inferred output. Reject union-valued member, broad string variables, spread open arrays, and earlier narrowing that makes the final configured domain disagree with the output (e.g. literal('a').oneOf('a','b')). A later arbitrary transform clears evidence even if the TypeScript type does not change. Type widening can erase static evidence while runtime still sees the configured finite domain; this is a normal widening of the description of that runtime contract, not a way to change behavior. Explicit requiredKeys override semantics need a final decision when terminal evidence is also present. Numeric raw-key adaptation is still unsolved.

## EE3: tuple input allocation is not the same as terminal output evidence

Experiment: configured tuple supplies its own computed fixed input width or rest allocation; array supplies rest; length(n) specifies n. Parent accepts {spread:child} if supported typed evidence exists, otherwise explicit take is required. Explicit take overrides derived default. At most one rest as before. Snapshot width from actual normalized plan, never mutable raw params. Verified direct Steps, Pipeline, asStep, use, registration alias, fixed, zero/rest, and length. No JS variadic spread syntax change.

```ts
const a = v.tuple([v.literal(1), v.literal(2)])
const b = v.tuple([v.literal(3), v.literal(4)])
v.tuple([{ spread: a }, { spread: b }])
v.tuple([{ spread: a }, { spread: v.array(v.boolean()) }, { spread: b }])
v.tuple([{ spread: v.array(v.number())
	.length(2) }, { spread: b }])
```

Counterexample (verified): array(number()).transform(xs => xs.slice(0,2)).length(2) succeeds on length three; selecting take=2 from its final length predicate rejects a parent input that should succeed with take=3. Likewise transform before a terminal tuple can change cardinality. Even terminal tuple's own input constraint is not necessarily the original pipeline input constraint. Conversely a tuple at the beginning can consume a known fixed width even if later transformation changes output width.

Therefore distinguish OutputDomain and InputExtent/Allocation. Terminal evidence alone suffices for Record's success-domain question. For Tuple, either explicitly adopt a terminal-based default allocation convention (tested but not recommended as a proof) or introduce conservative input-boundary evidence (recommended for further research): derive width from initial shape and only refine through steps whose cardinality-preservation contract permits it. Arbitrary intermediate transform is a proof barrier. Keep explicit take for ambiguous/intentional allocation. Do not infer input extent from TS output tuple size. The current patch intentionally tests the counterexample rather than solves conservative input-extent propagation. This is a separate public behavior decision; do not remove take universally.

## EE4: experimental evidence and costs

Reproduce on clean 25420e1:

```sh
git apply design/experiments/terminal-evidence-probe.patch.txt
cp design/experiments/terminal-evidence-probe.ts.txt packages/stepweave/src/terminal-research.unit.test.ts
cp design/experiments/record-terminal-probe.ts.txt packages/stepweave/src/record-terminal-research.unit.test.ts
pnpm test:types
pnpm test:unit
pnpm build
pnpm test:scalability
```

Source typecheck, focused lint, 152 runtime tests (including 12 new), declaration build/publint and all 17 existing public type-scalability fixtures passed after refinement. Initial intersection-based evidence carrier passed source tests but regressed nested-50 with TS2589. Named generic on Step instead of an intersection fixes the observed depth regression. Earlier TS4023 declaration-build blocker also resolved. Final report compared against unchanged baseline in terminal-evidence-scalability.json, using the same Node/TS versions and isolated consumer fixtures. No full CI, exact packed consumer contracts, bundle tree-shaking experiment, record catalog integration, new depth gates for omitted take, or runtime benchmark. A separate evidence lifecycle design and safe input-boundary experiment are prerequisites before production.

Compiler instantiation deltas on the 17 existing fixtures ranged from -2.4% to +7.7%. The largest increase was distinct-fluent-200 (167272 -> 180099); nested-50 (11230 -> 11044) passed. These are measurements of the prototype, not a performance guarantee. The raw comparison is retained as experimental evidence.

Follow-up: [Input-boundary evidence](input-boundary-evidence.md) validates a conservative alternative to EE3 terminal allocation and records its costs.
