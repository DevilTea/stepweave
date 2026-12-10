# Exact length output refinement (research)

Status: follow-up to BE4 (bc4ce81). No production changes or new canonical decisions.

## LR probe: output refinement is possible within existing dependent authoring

Change LengthContract.output from the identity type to RefineLength<currentInput, args[0]>; implement the already checked success with the same localized assertion pattern as literal/oneOf. No new Core support is required to map an input type and a configured bound to an output type. Three variants were evaluated on the BE3 evidence probe.

### A: eager tuple materialization

For arrays, expand up to a budget of 64 slots; preserve an existing compatible fixed tuple, readonly, literal positions, structural extras via a fallback intersection, distribute literal union bounds, and preserve broad/dynamic/unsupported numeric bounds. The cap is experimental, not an accepted API promise.

An isolated public consumer (TS 6.0.3, strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes) passed exact assertions:
- array(number()).length(2) -> [number, number]; parent tuple spread + string -> [number, number, string].
- Direct length(2).run, fluent, and createPipeline agree. Readonly array -> readonly [number, number]; exact readonly tuple unchanged; contradictory fixed tuple length -> never.
- [1,...number[]] with length(3) -> [1,number,number]; optional [1,2?] with length(2) and suffix-bearing variadic [1,...number[],3] length(4) remain intersections with known length. Brand preserved. Bounds 0 -> []; 1|2 -> [number] | [number,number]; number -> number[]; 1000000 -> number[] & {length:1000000}; fraction -> number[]; non-array string/structural type unchanged.
- **Rejected as a universal policy:** the existing length Step deliberately counts slots including holes. length(2).run(success(new Array<number>(2))) succeeds; the public consumer typed result.value[0] as number even under noUncheckedIndexedAccess, but printed undefined at runtime. Native length does not validate presence. Reusing an arbitrary transform's output can introduce holes too. Do not silently change LR1 runtime semantics or justify this as a complete proof.

### B: length-only refinement

Return the original array type intersected with the measured literal length (preserve exact compatible tuples; impossible fixed length yields never). No unbounded recursion, no additional index-presence assertion. Same sparse example now gives a compiler error when assigning index 0 to number under noUncheckedIndexedAccess. However spreading number[] & {length:2} with TypeScript's variadic spread still yields number[] rather than an explicit pair. Observed pair output number[] & {length:2}; composite output [...number[],string].

### C: conservative dense spread materialization

Array validator builds a fresh dense output using push for each successful child. Length is identity on success. The third experiment adds a test-only denseOutput marker to the initial array evidence and uses the distinct array-length-density relation; tuple may materialize fixed slots only when the complete known prefix preserves that relation, the initial operation establishes density, and the child's output type has a known literal length. No new Core changes beyond the prior BE3 probe. The marker's placement inside the input-boundary summary is a convenience for the experiment, not the proposed final evidence taxonomy: output density is an output fact, separate from original input allocation.

Public consumer verified: array(number()).length(2) still returns number[] & {length:2}, but tuple([{spread:pair},string()]) returns [number,number,string]; direct createPipeline child and nested asStep agree. Arbitrary transform constructing a sparse output erases the dense proof and the parent returns the wider [...number[],string] type. The runtime fixture verifies actual dense output and sparse counterexample. This avoids claiming extra index presence for a general length-only validator. Like native TypeScript arrays, widened array element types still rely on the normal JS/TS array model; no universal absence-of-holes guarantee. A custom author declaring preservation is trusted, and current BE3 identifier-concreteness issues remain.

This is a partial proof, not the final desired API: direct length on a dense validated pipeline still exposes the intersection, not an exact tuple. A generic output evidence summary or context-dependent refinement in Step authoring could express this without hiding dense brands in every public array output or making Fluent and createPipeline diverge. Avoid forcing this into Core before comparing simpler alternatives. Unknown/suffix/optional/large/mixed cases need a conservative fallback. Existing LR1 says preserve original type, so output narrowing is a public contract change requiring decision.

## Verification and costs

A: source typecheck, 154 runtime tests, build/publint, 17 existing scalability fixtures, public consumer. B: source typecheck, build/publint, public consumer. C: source typecheck, focused lint, 154 runtime tests, build/publint, 17 scalability fixtures, public consumer/runtime. Existing scalability fixtures do not stress length-specific refinements; all 17 pass, the largest observed C vs BE3 difference is tuple-spread-80 (262,971 -> 263,627 instantiations). Keep raw data in length-output-scalability.json. Dedicated depth/union and packed consumer gates, custom dangerous evidence, mutable aliasing/proxies, precise variadic reconstruction, and full CI remain unverified.

## Reproduce

Start on clean bc4ce81 or a research descendant with unchanged source, apply the existing input-boundary-probe.patch.txt and copy its two source test probes as in BE3. For A apply length-output-refinement-probe.patch.txt; for B apply length-output-conservative-probe.patch.txt instead; for C apply B then length-dense-spread-probe.patch.txt. Build first and use the same isolated public consumer setup from BE4, substituting the corresponding length-*-consumer.ts.txt fixture. Include --noUncheckedIndexedAccess --exactOptionalPropertyTypes on tsc; omit --noEmit to run the emitted .mjs. A intentionally prints undefined despite a static number assertion; B and C reject the same unsafe assignment via @ts-expect-error. C also checks actual execution behavior.

Recommendation: keep length-only semantics and support output refinement; separate density facts from input allocation when designing the general Evidence authoring contract. The user can decide whether exact direct tuple materialization is necessary for proven dense pipelines; do not weaken general structural length semantics to get it.
