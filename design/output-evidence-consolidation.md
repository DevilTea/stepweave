# Consolidating contextual evidence (E probe)

Research follow-up to D (cbadaaf), after acceptance of the contextual output-evidence direction. No production source changes or frozen API in this commit.

## Representation

D transported terminal evidence, input boundary, and output fact as three separate generic parameters. E merges terminal and output into one phantom carrier (the input-boundary summary remains independent). No additional generic parameter over BE3's Step/Pipeline shape.

- A configured local Step has LocalEvidence<T> (configured declarations).
- An assembled Pipeline/asStep has ComposedEvidence<T,Q> (terminal declaration and independently established output fact).
- Unknown information collapses to unknown, not an empty wrapper. Without this collapse the existing native fluent overload implementation in test.unit.test.ts was rejected by TypeScript (TS2394).
- EvidenceOf<S> continues to expose the terminal declaration; FactOf<state> extracts the current output fact. The local/composed tag is internal, not new authoring syntax or runtime metadata.
- AdvanceState applies a local Step's preservation declaration to the incoming fact; a composed child uses only the proof it established on its own. This distinction is necessary: applying the child's *terminal* preservation instruction to an outer fact would skip any earlier unknown transform inside the child.
- Step authoring still declares evidence.outputFact / evidence.preservesOutput; dependent contracts read currentEvidence. Names are provisional. Explicit FluentOverride Next remains a trusted escape path.

This is a generic-count and semantic cleanup, not a decrease in every implementation metric: the Core gains a few helper types and emitted declarations grow slightly relative to D. The six generated runtime .mjs files are identical by SHA-256 between E and rebuilt D (no extra runtime machinery in E). Runtime metadata remains per configured step, not a new aggregate fact summary.

## Regression discovered and fixed

D's AdvanceOutput checked the static OutputCarrier before the preservation declaration. A normal non-dependent Step with preservesOutput therefore discarded the input fact. D's dependent implementation did not exhibit that problem; the custom proof here distinguishes them.

Public custom consumer: nonempty creates [42] with output number[] and outputFact 'custom-nonempty'; clone copies without changing extent and declares preservesOutput; dependent head returns value[0], with number if the custom fact is known and number|undefined otherwise. Core has no knowledge of their names or semantics. The same four exact-output assertions fail on rebuilt D but pass on E: registered fluent, use, createPipeline, nested independently establishing asStep.

Negative/edge checks: standalone run, arbitrary transform truncating to an empty array, recovery, widened Pipeline and a nested clone pipeline built independently without any initial fact all remain number|undefined; a union of establishing/non-establishing Steps in createPipeline also remains number|undefined. Tests execute the positive cases and actual truncation. The existing contextual length consumer passes unchanged on E.

## Cost and verification

TypeScript 6.0.3 / Node 24.20.0: 154 runtime tests, source typecheck, both isolated public consumers (strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes), focused lint, build/publint, 17 existing + 4 dedicated public compiler scalability fixtures all passed. E vs recorded D: existing instantiations -1.10% to +1.94%; dedicated -0.03% to +0.46%. Comparing same fixture/source/compiler; timings single-run observations. E runtime JS checksum equals rebuilt D. The previous 64-length union cost vs C remains; E does not aim to optimize tuple materialization.

## Recommendation and remaining boundaries

Prefer E over D: removes a generic dimension, models local vs composed correctly, fixes ordinary Step preservation, avoids a meaningful compiler-cost regression. Do not expose carrier layout as author API. Neither prototype is a formal proof of an author's implementation; a declared fact may be wrong or conflict with another plugin. Namespaced identifiers, clear fact semantics, and localized implementation assertions/tests should be considered for the author contract. No multi-fact algebra proposed; an opaque fact may be a richer structural type, but arbitrary conjunction/merging/transfer functions are not tested. Existing single-fact rule may preserve old evidence instead of establishing new when both are declared; the final semantic contract should explicitly avoid ambiguity. A nested pipeline that merely preserves incoming facts is conservative rather than context-polymorphic; no new support for evidence-bearing CaseSteps or arbitrary fluent overrides validated here. Input-boundary issues (nonconcrete widths, multiple rest) remain independent unresolved research, as does runtime aggregate evidence inspection. No full CI/packed-contract run. Recommend settling evidence contract semantics before production implementation, and then tackling boundary correctness and Record/tuple integration.

## Reproduce

Clean cbadaaf or descendant with unchanged source: git apply design/experiments/output-evidence-consolidated-probe.patch.txt (full patch from committed source, not incremental to D); copy BE3 source probes input-boundary-probe.ts.txt and record-terminal-probe.ts.txt into terminal-research.unit.test.ts and record-terminal-research.unit.test.ts as before. Build; copy length-context-consumer.ts.txt and output-evidence-custom-consumer.ts.txt into isolated package consumer as .mts; compile and execute using the same flags in D document. Run length-context-scalability.mjs and pnpm test:scalability. Reverse patch and remove the copied source probes. Raw numbers in output-evidence-consolidated-scalability.json.
