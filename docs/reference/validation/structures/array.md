# array

Array

Validates array elements in index order using an owned child.

Accepts owned synchronous validation Steps (including unknown-input dependent Steps) and configured Pipelines, including fluent Builders. Child inputs must admit unknown and child failures must be validation issues or never. No callback form or implicit async promotion.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { array, string } from 'stepweave/validation'

const item = createPipeline({ mode: 'sync', steps: [string()] })
const step = array(item, 'collect-all')
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute(['a', 'b'])
```

## Factory signature

```ts
<const S extends ValidationChild>(item: S, policy?: Policy | undefined): Step<unknown, Output<ChildStep<S>>[], Issues<Causes<Bound<ArrayContract, { O: Output<ChildStep<S>>; E: IssueCause<ErrorOf<ChildStep<S>>>; }>>>, "sync", { readonly kind: "local"; readonly terminal: ArrayEvidence; }, { initial: { readonly kind: "stepweave.validation/segment-width"; readonly take: "rest"; }; refined: unknown; relation: "stepweave.validation/array-length"; clean: true; }>
<O, E = never>(item: ValidationChild<O, E>, policy?: Policy | undefined): Step<unknown, O[], Issues<Causes<Bound<ArrayContract, { O: O; E: E; }>>>, "sync", { readonly kind: "local"; readonly terminal: ArrayEvidence; }, { initial: { readonly kind: "stepweave.validation/segment-width"; readonly take: "rest"; }; refined: unknown; relation: "stepweave.validation/array-length"; clean: true; }>
```

## Own failures

- `notArray`: Expected array

Child failures depend on the configured child Steps.
