# Contextual length refinement (D probe)

Research only. Builds on BE3 and the accepted direction in length-output-refinement.md. The new full-source patch is relative to the clean research branch at 7c8bde4; it includes BE3 and conservative length semantics. No production changes or canonical API decision in this commit.

## Contract tested

A dependent Step can opt to read `this['currentEvidence']` in addition to `currentInput` and configured args. Core carries an independent success-output fact through Step/Pipeline/Builder as a phantom parameter Q, not on the user value. Authoring declares `evidence.outputFact` (establish a fact) or `evidence.preservesOutput` (preserve a compatible fact). Unknown steps clear the fact. Recovery and raw channels clear it; new validated output can establish it again. Direct run/forInput starts with unknown evidence. Pipeline asStep carries independently established output facts (does not promise a context-dependent transfer function).

For this prototype, array establishes 'dense-array' after constructing a fresh output, and length preserves that fact. Length reads it to decide whether to materialize a tuple (maximum 64 slots, conservative structural fallback). No array-specific logic in Core, no extra runtime validation or value brand. Generic Run is checked against arbitrary Q as well as currentInput, with the same localized assertion for length success; this is still author trust, not a proof of the implementation. Tuple no longer needs the C probe's density-specific spread logic.

Input-boundary evidence and output facts are independent: after transform, re-running array establishes density without restoring proof of original input allocation. The C marker within initial boundary was removed. The configured Definition includes the author fact/preservation metadata; the aggregate output fact is type-only in this experiment. A nested definition has its child definitions, but no new runtime output-fact summary.

## Evidence

Public isolated built consumer under strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes:
- Fluent array().length(2), use(length(2)), createPipeline, nested asStep (both assembly paths), async builder => [number, number].
- Tuple with inferred fixed spread => [number, number, string].
- Dynamic length then literal length preserves fact and materializes; literal union 1|2 => [number]|[number, number]; 0 => []; incompatible existing fixed tuple => never; 1000000 => intersection, no unbounded recursion.
- Standalone run, explicit forInput, transform, recovery, raw, nested recovery and widened Pipeline => conservative number[] & {length:2}. Revalidating via array after a barrier restores direct exact output.
- Runtime execution: fixed spread is dense, ordinary length accepts a sparse array, transform can mutate the original array and leave a hole; type does not falsely assert its slot after a barrier.
- Value-brand alternative: a generic function `mutate<T extends number[]>(xs:T):T` can delete the first slot and return the same object. Native TS preserves an intersection brand across this function; the runtime counterexample contradicts density. A brand-only approach cannot safely prove ongoing density without additional barriers or immutability/ownership constraints. Context probe correctly clears the fact after the same callback. This is a minimal standalone brand counterexample, not a full integration of a branded authoring API.

## Costs

154 runtime tests (including two previous research test files); source typecheck, build/publint, focused lint and 17 existing public scalability fixtures passed. Dedicated fixtures compare C and D (same machine/compiler, same source, same length assertions valid on both): 200 fluent length calls 10,466 -> 11,338 instantiations; 200 direct length calls 58,476 -> 62,262; 64 length union 10,353 -> 36,580; 80 length spreads 48,266 -> 47,768. Existing 17 fixtures range 0 to +14% instantiations relative to recorded C. These are observations, not performance gates; timings single run. Union has larger cost because D materializes explicit tuple members whereas C returns intersections. Dedicated fixture verifies length, not full equality; exact shape is tested separately by public consumer.

## Limits / recommendation

D is feasible but adds one phantom parameter and Evidence Context to all assembly paths. The fact algebra is intentionally tiny: one fact or unknown, no general intersection/merge of facts; string identifiers and authors are trusted. No arbitrary runtime mutation protection after execute returns; native mutable tuple limitations remain. Nested pipelines only export independently established facts, and forInput deliberately loses contextual dependent refinement (even when appended after a dense array). Unknown identity transforms also erase facts. Do not claim full contextual composition, support for every CaseStep/custom override, unions of multiple evidence-bearing steps, custom conflicting identifiers, nested output metadata, or full CI/packed consumer verification. Earlier BE3 input boundary issues (concrete widths, multiple rest) remain open. No global automatic output fact preservation across arbitrary success callbacks.

Recommendation: accept D as feasibility evidence, not API freeze. If contextual evidence is adopted, keep it entirely at Step authoring/Pipeline type state (not value brands), require explicit fact establishment/preservation, clear unknown channels, and use bounded refinement with conservative fallback. Before production adoption, compare a smaller version that combines the existing evidence carrier with an output summary rather than adding a seventh generic, and verify custom authoring and nested composition. Whether widening should erase proof and exact output shape for length is a public contract choice.

## Reproduction

Clean 7c8bde4 or descendant with unchanged production source. Apply `git apply design/experiments/length-context-probe.patch.txt`; copy input-boundary-probe.ts.txt and record-terminal-probe.ts.txt into the two source research test paths as in BE3. Build. Copy dist and package.json into an isolated node_modules/stepweave folder and rename length-context-consumer.ts.txt to probe.mts. Compile with strict/noUncheckedIndexedAccess/exactOptionalPropertyTypes, module nodenext, target es2022, and run emitted probe.mjs. Run the dedicated benchmark via `node design/experiments/length-context-scalability.mjs`; existing via pnpm test:scalability. For C apply its three previous patches instead. Reverse experimental patch and remove only the two copied test files to restore source.
