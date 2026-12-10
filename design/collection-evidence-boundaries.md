# Collection evidence boundary integration (E2)

Status: research candidate following E (f0beb2e). No production API frozen or source changes committed by this research.

## Minimal evidence rules

- Evidence is author-declared, a trusted contract rather than independently verified implementation. Keep the carrier representation private. Terminal metadata, input constraints, and current-output facts have distinct semantics; do not add multi-fact algebra.
- A success-channel step either establishes its declared outputFact, preserves an incoming compatible fact with preservesOutput, or clears the fact. Establishment takes precedence if both are declared; no implicit conjunction. A composed Pipeline exports only its independently established output fact; its terminal instruction must not be reapplied to the outer input fact.
- Transform, recovery and raw result barriers clear the output fact. Recovery/raw also clear original input constraints. Ordinary success transforms cannot invalidate a fixed input requirement needed for previous success, but break its relation to subsequent checks.
- Use namespaced string identifiers for validation-specific kinds and relations/facts (stepweave.validation/segment-width, /finite-members, /array-length, /dense-array). They are JSON-inspectable; namespaces avoid accidental collision, not malicious use. Custom authors own their identifiers. Static boundary preservation requires the same concrete relation on both sides; broad string, unions and open patterns deliberately lose refinement, even if runtime values happen to match. Runtime relation comparison is strict equality.
- Custom step authoring syntax and metadata snapshot semantics still need final documentation; nested preservation-only steps conservatively clear incoming facts. No arbitrary fluent override or CaseStep proof mechanism added.

## Tuple width

Compute input width from configured segments, not output tuple length. Single children consume one. An explicit take overrides the inferred initial/refined input boundary. A fixed initial numeric width takes precedence over a later numeric refinement; a rest width is usable only on the clean path. Fixed-width tuples with no spread have the configuration tuple's length type directly. Spread widths add bounded numeric literals/union alternatives; broad numbers, large segment widths (>64), or accumulations beyond the prototype budget (256-index check before addition) fall back to number. The exact amount is stored in runtime metadata; the static numeric kind is sufficient to compose. One definite rest yields rest. Unknown dynamic configs remain conservative.

Reject two statically definite rest segments in both direct factory and fluent contracts. A conditional policy rest parameter avoids generic inference failure encountered with a self-referential intersection on the configuration argument (including NoInfer). No extra argument is required for valid configurations. The invalid diagnostic is "Expected 2 arguments" or an uninhabitable policy argument, not ideal; refine if possible without losing inference. Union-valued or dynamically sized configurations may reach runtime; runtime still rejects actual multiple rests and invalid numeric widths. Broad numeric values are not a problem merely because they are broad: each configured instance snapshots a single numeric value, so it can safely select a fixed segment after runtime checks.

Examples (source probes cover direct/fluent, literal/union/dynamic/large widths, transforms and nested pipelines):

```ts
const pair = v.array(v.number())
	.length(2)
const more = v.tuple([v.string(), { spread: v.array(v.number()) }])
const schema = v.tuple([{ spread: pair }, { spread: more }])
// [number, number, string, ...number[]]; one rest

v.tuple([{ spread: pair }, { spread: pair }])
// [number, number, number, number]; input width 4

v.tuple([{ spread: more }, { spread: more }])
// TypeScript rejects definite multiple rests.
```

Runtime width extraction also checks the namespaced kind before accessing a custom input-evidence object; unrelated evidence is not interpreted as a segment width.

## Record

Re-run the native Record witness prototype with namespaced terminal kind and same Evidence carrier. Finite output keys require every required destination, not just accepted source keys; the key pipeline still executes (including transformations), numeric aliases canonicalize, collisions fail. Terminal literal/oneOf supplies a concrete witness only if it exactly matches the actual required part of the key output. Otherwise explicit requiredKeys is required. Open Record<string,V> stays open. No Partial<Record> compromise. No production record Step yet.

## Reproduce

Apply `design/experiments/collection-evidence-boundaries-probe.patch.txt` to clean f0beb2e source (full patch, not incremental to E). Copy `collection-evidence-boundaries-consumer.ts.txt` and `record-evidence-boundaries-consumer.ts.txt` from experiments to src/terminal-research.unit.test.ts and src/record-terminal-research.unit.test.ts respectively. Run pnpm test:types, pnpm test:unit, pnpm build, pnpm test:scalability, node design/experiments/length-context-scalability.mjs, isolated E public consumers and publint. Reverse patch and remove the copied files. Production source remains on main's existing contracts.

## Verification

TypeScript 6.0.3 / Node 24.20.0: source typecheck, 156 runtime tests in 60 files, focused lint, build/publint, two isolated E public consumer compile-and-run checks, all 17 existing and four dedicated scalability fixtures passed. Metrics in experiments/collection-evidence-boundaries-scalability.json. Ordinary 200-item tuple returned to essentially E's baseline after the plain-tuple fast path; fixed spread width calculation adds compiler work to spread-heavy schemas. No full CI, generated docs, packed-record consumer or production migration verified. Use budgeted width inference and avoid broad relation matches.

Compared with E, the 200-item validation tuple rose from 160,445 to 160,549 instantiations (+0.06%); the 80 spread tuple rose from 267,847 to 289,985 (+8.27%); the 80 array/length spread fixture rose from 47,849 to 69,101 (+44.41%). The latter has observed check time 0.31s vs 0.35s. All other existing fixtures changed by -0.14% to 0.00%; the other three dedicated fixtures by +0.14% to +0.79%. The spread-specific overhead warrants monitoring and an exact-width-versus-fixed-kind comparison during production integration; timing is not a gate.
