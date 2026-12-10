# Input-boundary evidence: preserve only what composition proves

Status: experimental follow-up to EE1–EE3 (96cd60a). The general author-declared evidence direction was accepted. The boundary representation, allocation policy, and public authoring API below are candidates, not production contracts.

## BE1: distinguish boundary facts

Record needs a finite **success-output domain**, while tuple spread allocation needs an **original-input extent**. Last-step evidence is not sufficient for the latter. A factory's configured evidence is still static contract + owned runtime snapshot (no operation-name matching, source parsing, or deriving facts from the TypeScript output tuple).

The prototype adds a constant-size summary (initial input evidence, optional refinement, matching preserved relation, and whether the prefix is clean). Core mechanics only compare relation identifiers and carry opaque values. Validation plugins define segment-width, array-length, finite-members and allocation policy. No full tuple of fluent history is carried in types. The summary is also attached to nested asStep Definitions at configuration time; runtime execution remains definition-driven. The author is trusted about the semantic truth of evidence in the same way as the success type.

- Start with the initial success step's declared input evidence. An initial unknown operation prevents reconstructing the original input relation from a later local check.
- Append a success-channel operation: retain previously proven fixed input constraints, even after a transformation of the output. Refine only when both sides advertise the same preserved relation. A step without preservation blocks later refinements.
- Failure or result channels can turn an earlier failure into success; clear the summary. Later local checks do not restore it.
- Nested asStep exposes its own summary rather than mistaking its last child evidence for the original input. A nested child with internal recovery does not supply a boundary proof, but a success-channel nested step cannot rescue earlier failure in its parent.
- Omitted take: use a proven fixed initial extent first, then a fixed refinement, else a clean rest allocation. Rest is an allocation convention, not an assertion of arbitrary-length validity. Explicit take is still supported for deliberate allocations. Multiple rest spreads remain invalid.

## Verified DX

```ts
const pair = v.tuple([v.number(), v.number()])
const two = v.array(v.number())
	.length(2)

v.tuple([{ spread: pair }, { spread: two }])
v.tuple([{ spread: pair.transform(xs => xs.slice(0, 1)) }, v.string()])
v.tuple([{ spread: two.transform(xs => xs.slice(0, 1)) }, v.string()])
v.tuple([{ spread: v.array(v.number()) }, v.string()])

const ambiguous = v.array(v.number())
	.transform(xs => xs.slice(0, 2))
	.length(2)

// Not enough original-input evidence: omitted take rejected both statically
// and by construction from JS. A deliberate allocation works:
v.tuple([{ spread: ambiguous, take: 3 }, v.string()])
```

The pair transformation consumes two input items but emits one output item. The ambiguous child succeeds on three input items and emits two; using its terminal length as take=2 was the counterexample in EE3. Tests also cover direct Step, createPipeline, use, registration alias, dependent forInput, nested asStep, explicit type widening, recovery/raw-result barriers and immutable configured length.

## BE2: lifecycle and remaining risks

Recommended lifecycle for a production design:
- Evidence is optional, explicitly typed in author contract, configured once, immutable owned data. Namespace identifiers; don't use arbitrary field names as implicit capabilities in the finalized contract. Validate supported evidence shapes at consumers.
- Terminal success evidence is replaced by a subsequent Step, erased by ordinary transform/recovery/raw. A later declared success Step can supply new terminal evidence even though the original-input boundary cannot be restored.
- Exact configured dependent forInput may keep the same evidence; broad Step/Pipeline annotations erase static proof. Explicit Fluent overrides may conservatively omit or explicitly describe evidence; no compiler proof of arbitrary user implementations. Direct runtime still sees owned metadata after widening.
- Restrict authoring evidence for failure/result and case-based authoring until explicit semantics are designed. Prototype suppresses non-success runtime evidence but still allows the low-level options; authoring state-machine gating is not implemented.
- Matching preservation identifiers must be concrete and unambiguous at type and runtime levels. The prototype assumes built-in literal identifiers; a widened/union-valued custom relation can incorrectly satisfy its conditional relation check. Reject or erase such declarations before public rollout, with regression fixtures. Evidence snapshots currently shallow-freeze arbitrary metadata (built-ins freeze nested data); define immutable/serializable evidence ownership before publishing.
- Tuple static width only distinguishes ordinary non-spread tuple from broad width for mixed spread configs. A mixed fixed tuple can currently lose a valid proof after transform; keep explicit take until precise type classification is justified. Empty nested pipelines, nested refinements across arbitrary boundaries, custom preserving steps, invalid numeric lengths, conflicting length constraints, output-only annotations and large implicit-spread trees need further review. Do not infer input extent from output tuple size.
- Record's prior terminal finite-members witness remains semantically separate; actual requiredKeys conflict policy, numeric raw key adaptation, and exhaustive native Record semantics integration remain open. This patch does not ship record.

## BE3: measured engineering cost

The initial second generic with a full recursive Context receiver passed all existing 17 scalability fixtures but repeated fluent-50/200 went from 26,085 (EE prototype) to 104,878 instantiations. Narrowing AutoEntry's this receiver to only the existing phantom state and boundary carrier removed recursive structural comparison; the same fixtures then needed 6,629 instantiations. Factory-registry-16: 49,201 -> 129,933 -> 19,400; factory-registry-128: 540,097 -> 634,829 -> 384,296. This controlled change supports adopting a narrow inference receiver independently of whether boundary evidence ships. Other fixtures still have nonzero increases (nested-50: 11,044 -> 12,872; distinct-fluent-200: 180,099 -> 188,027). Same TS 6.0.3 / Node 24.20.0; report instantiations rather than treating wall time as a guarantee. Both raw variants alongside previous baseline retained in input-boundary-scalability.json.

Verified on probe: source typecheck, 154 runtime tests across 60 files, focused lint, build/publint, all 17 public consumer scalability fixtures. No full CI, packed consumer-specific implicit-spread tests, bundle benchmark or runtime regression benchmark. Prototype recomputes boundary during construction; runtime cost is not measured. Do not merge to main yet.

Reproduce from clean 96cd60a (or its research descendants with unchanged source):

```sh
git apply design/experiments/input-boundary-probe.patch.txt
cp design/experiments/input-boundary-probe.ts.txt packages/stepweave/src/terminal-research.unit.test.ts
cp design/experiments/record-terminal-probe.ts.txt packages/stepweave/src/record-terminal-research.unit.test.ts
pnpm test:types
pnpm test:unit
pnpm build
pnpm test:scalability
```

Recommended next: resolve public evidence contract and concrete relation policy; tighten proof/metadata parity tests; then implement evidence independently before Record/Set/Map or tuple convenience changes.

## BE4: isolated public declaration inference follow-up

User asked whether static inference actually works, not only runtime allocation. Built the probe and compiled an isolated consumer with only its public package.json/dist (TypeScript 6.0.3, strict, noEmit). The fixture in experiments/input-boundary-consumer.ts.txt includes exact type equality assertions and negative diagnostic assertions. All passed.

Observed type aliases:
- Fixed: [1, 2, 3, 4]
- Rest: [1, 2, ...number[], 3, 4]
- Pair: number[]
- PairBoundary.refined.take: 2 (literal; checked)
- FixedArray: [...number[], string]
- Sliced: `[...(1 | 2)[], string]`
- Explicit: [1, string]
- Allowed: [...number[], string]
- MultipleRest: number[] (currently accepted by the compiler, rejected by the constructor).

The fixed input allocation proof and output precision are independent. Current length(n) is an identity-output validation step, not a dependent output cardinality refinement. A callback returning slice() likewise produces an array, not a fixed-length tuple; a callback returning a const tuple retains precise output. An explicit take constrains allocation only; it does not assert child output cardinality. Do not claim fixed-length output from input evidence. Static rejection of multiple rest spreads and conflicting explicit allocation remains a separate potential improvement; current constructor checks still apply.

The negative diagnostics establish rejected omission after unknown initial transform, unknown cardinality-changing transform, recovery, and explicit widening. The source-level record probe also already asserts exact Record<'a' | 'b', number> from a lowercasing pipeline followed by oneOf, with negative cases for arbitrary transforms and non-concrete witnesses. Record is not part of the published package yet.

Reproduce after applying the BE3 patch and building:

```sh
d=$(mktemp -d)
mkdir -p "$d/node_modules/stepweave"
cp -r packages/stepweave/dist packages/stepweave/package.json "$d/node_modules/stepweave/"
cp design/experiments/input-boundary-consumer.ts.txt "$d/probe.mts"
pnpm exec tsc --ignoreConfig --strict --noEmit --module nodenext --target es2022 --skipLibCheck "$d/probe.mts"
```

No production source changes in this follow-up.

Follow-up: [Exact length output refinement](length-output-refinement.md) verifies dependent output narrowing, the sparse-array counterexample, and dense spread alternatives.
