# set

Validate Set items

Validates every item of a genuine native Set in insertion order with a synchronous validation Step or Pipeline. Returns a fresh native Set of the child output type, including for an identity child. Cross-realm Sets are accepted; fake prototypes and proxies without native collection internal slots are rejected. The native iterator is used rather than an override on a subclass.

Items are shallowly snapshotted before executing any children. Collection changes made by a child do not change the original traversal, but referenced objects are not cloned. This has linear up-front time and allocation even in fail-fast mode.

Transformed items must remain unique under native SameValueZero equality: NaN equals NaN, signed zeros coincide, and distinct object identities remain distinct. The first successful insertion owns the destination; later duplicates report duplicateTransformedItem at the original insertion index. Child Issues also prepend the original insertion index. Collect-all continues in source order; no partial Set is returned on failure.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { set, string } from 'stepweave/validation'

const v = createBuilder({ set, string })
const pipeline = v.set(v.string()
	.transform(value => value.toUpperCase()))
const result = pipeline.execute(new Set(['a', 'b']))
```

## Factory signature

```ts
<const S extends ValidationChild>(item: S, policy?: Policy | undefined): Step<unknown, Set<Output<ChildStep<S>>>, Issues<Causes<Bound<SetContract, { O: Output<ChildStep<S>>; C: IssueCause<ErrorOf<ChildStep<S>>>; }>>>, "sync", unknown, unknown>
```

## Own failures

- `notSet`: Expected Set
- `duplicateTransformedItem`: Duplicate transformed Set item

Child failures depend on the configured child Steps.
