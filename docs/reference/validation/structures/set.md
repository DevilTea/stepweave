# set

Validate Set items

Validates every item of a genuine native Set in insertion order with a synchronous validation Step or Pipeline. Returns a fresh native Set of the child output type, including for an identity child. Cross-realm Sets are accepted; fake prototypes and proxies without native collection internal slots are rejected. The native iterator is used rather than an override on a subclass.

Items are shallowly snapshotted before executing any children. Collection changes made by a child do not change the original traversal, but referenced objects are not cloned. This has linear up-front time and allocation even in fail-fast mode.

By default transformed items must remain unique under native SameValueZero equality: NaN equals NaN, signed zeros coincide, and distinct object identities remain distinct. The first successful insertion owns the destination; later duplicates report duplicateTransformedItem at the original insertion index. Child Issues also prepend the original insertion index. Collect-all continues in source order; no partial Set is returned on failure.

Set alone supports explicit opt-in deduplication: `set(item, { onDuplicate: 'dedupe', policy: 'collect-all' })`. The default onDuplicate is reject and the default policy is fail-fast; a positional policy string remains supported. Deduplication evaluates every item that traversal reaches, then uses native Set insertion semantics, retaining the first insertion order. Child failures are never suppressed. Statically guaranteed dedupe removes only this Set's own duplicateTransformedItem cause; optional or dynamic settings retain it conservatively, and nested child causes remain. Configured Definition evidence snapshots the normalized options; the declared failure inventory still documents the entire factory family. Invalid options throw TypeError during configuration.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { set, string } from 'stepweave/validation'

const v = createBuilder({ set, string })
const pipeline = v.set(v.string()
	.transform(value => value.toUpperCase()))
const result = pipeline.execute(new Set(['a', 'b']))
const deduped = v.set(v.string()
	.transform(value => value.toUpperCase()), { onDuplicate: 'dedupe' })
	.execute(new Set(['a', 'A', 'b']))
```

## Factory signature

```ts
<const S extends ValidationChild, const A extends SetArgs = SetArgs>(item: S, ...args: A): Step<unknown, Set<Output<ChildStep<S>>>, "notSet" | keyof ([DuplicatePolicy & ConfiguredDuplicate<A>] extends ["dedupe"] ? Record<never, never> : { duplicateTransformedItem: DuplicateItem<Output<ChildStep<S>>>; }) extends never ? [IssueCause<ErrorOf<ChildStep<S>>>] extends [never] ? never : Issues<IssueCause<ErrorOf<ChildStep<S>>>> : Issues<Causes<Bound<SetContract, { O: Output<ChildStep<S>>; C: IssueCause<ErrorOf<ChildStep<S>>>; D: ConfiguredDuplicate<A>; }>>>, "sync", { readonly kind: "local"; readonly terminal: SetEvidence; }, unknown>
```

## Own failures

- `notSet`: Expected Set
- `duplicateTransformedItem`: Duplicate transformed Set item

Child failures depend on the configured child Steps.
