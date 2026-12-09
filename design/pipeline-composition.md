# Direct Pipeline composition research

Status: proposed refinement of EN4 (2026-12-09). User direction: research accepting Pipeline directly in composition, without a callback authoring form. Baselines: Stepweave main 7fe176c; equality-narrowing research 1bec1c2. No production implementation or new accepted contract yet.

## PC1 — Direct configured Pipeline as validation child

Recommend accepting the existing configured synchronous Step or Pipeline (including a fluent Builder, which already implements Pipeline) wherever array, object and union accept a validation child. No callback, builder factory, list of inline Steps, or implicit builder registry inheritance. Keep explicit asStep() for existing consumers. Examples:

```ts
const v = createBuilder({
  mode: 'sync',
  methods: { string, trim, minLength, array, object, union, literal },
})
const name = v.input().string().trim().minLength(3)
const items = v.input().array(name)
const person = object({ name, status: literal('active') })
const alternative = union([literal('auto'), name])
const plain = array(createPipeline({ mode: 'sync', steps: [string(), trim()] }))
```

Use a shared internal normalization at configuration time (once per child role, not per element or execution). Internally a Pipeline becomes the existing owned asStep view. Parent contracts still declare ordinary Step children; no change to runtime evaluation, child roles, failure origin, issue projection, or pipeline Definition execution. The complete nested PipelineDefinition is retained exactly as in explicit asStep composition. The outer Definition.params remains a raw invocation snapshot, so direct Pipeline and explicit asStep have different argument objects; do not claim whole-Definition object equality or portable serialization. The nested children metadata and operation identity agree.

Currently the structural validators accept unknown input and are sync-only. Accept only pipelines whose input admits unknown, whose mode is sync, and whose errors conform to Issues or never. A string-input pipeline, async pipeline (even if it contains only sync Steps), or arbitrary non-validation failure is not accepted. No implicit coercion, async promotion or failure conversion. A recovered or empty identity Pipeline with never failure is valid.

## PC2 — Ownership boundary

Pipeline is currently a structural type; an unchecked duck-typed asStep method could return an owned Step and silently bypass the framework ownership intent. Experiment adds an internal WeakSet of owned Pipeline objects, records both plain Pipeline and fluent Builder instances (Builder construction currently copies a Pipeline into a separate object), and only calls asStep on a recognized object. Existing configured Step ownership guard remains in place. Foreign runtime Pipelines, copied objects and fake asStep methods are rejected before invocation. The WeakSet does not strongly retain pipelines. No new public method, metadata symbol or structural spoofing behavior added. A forged structural Pipeline can still pass the static Pipeline type but is rejected at configuration, as required by runtime ownership. Public Pipeline branding is a separate compatibility question and not a prerequisite here.

EN4's dependent child conversion can share the same boundary: owned Step passes through, owned dependent Step accepting unknown gets a fixed view using forInput, owned Pipeline gets asStep. This probe covers the Pipeline case independently of the earlier dependent-child prototype; integration and its full validation remain work after acceptance. Do not infer permission to accept Pipeline in createPipeline.steps, Builder.use or arbitrary Core author contracts from the validation child experiment; those expansion points can be considered separately if needed.

## PC3 — Inference and compatibility

A naive Step<unknown,O,Issues<E>> | Pipeline<unknown,O,Issues<E>,sync> argument fails inference of a multi-step Pipeline with a union of separate Issues types: TypeScript infers one cause, rejects the others. An explicit .asStep() does not generally remove this inference trap. Inferring the entire child S then extracting its fixed view's output and distributive cause union succeeds. Apply this uniformly to array, object and union. Keep the existing explicit array<O,E> signature as a compatibility overload after the whole-child inference signature (including the previously tested array<unknown,never>). The single implementation remains generic over S and is accepted by the contract-first authoring API. Existing manual Fluent overrides stay aligned, and no extra user-authored types are required. This prototype uses a private ChildStep type projection and a localized assertion at configuration; public type inference is verified in source and built declarations.

## Reproducible evidence

The tracked source changes are stored as an experiment patch, not applied to the working tree. Apply only in a clean temporary checkout of the baseline:

```sh
git apply --unidiff-zero design/experiments/pipeline-child-probe.patch.txt
cp design/experiments/pipeline-child-probe.ts.txt packages/stepweave/src/pipeline-child-probe.unit.test.ts
pnpm test:types
pnpm test:unit
pnpm build
pnpm test:scalability
pnpm test:bundle
pnpm test:contracts
```

Node 24.20.0, TS 6.0.3: full source typecheck and 120 tests (116 baseline + four new) passed; all 15 scalability and eight bundle fixtures passed; exact packed runtime and declarations, 36 existing documentation examples, optional peer, tree shaking, export boundary and newly added direct child assertions passed. Evidence includes direct/fluent/plain Pipeline equality with explicit asStep, nested object/array/union outputs and exact errors, collect-all paths, union provenance, no-failure and recovered pipelines, mixed Step/Pipeline shapes, nested Definition metadata and operation identity, typed input/mode/error negative tests, rejection of copied and fake objects without invoking their methods, and foreign runtime Pipeline rejection in a separately imported distribution. The first packed fixture run had conflicting local variable names; corrected names and reran to success. No published package or CI run of this experimental patch; no regenerated docs or full pnpm check claim.

Compared to prior main, gzip bytes: inline-one 1240 -> 1256 (+16), string-only 3269 -> 3285 (+16), all-core 4066 -> 4083 (+17), all-validation 6045 -> 6095 (+50), all-public 7744 -> 7808 (+64). Hard tree-shaking assertions passed; no runtime overhead benchmark. Additional ownership registration affects Pipeline construction; actual cost is unmeasured.

Recommendation: accept PC1–PC3 alongside revised EN4. Implement a common child normalization boundary for both Pipeline and dependent steps, preserving runtime ownership and current type/mode/error checks. Leave callback composition out.
