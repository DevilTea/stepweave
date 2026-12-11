# map

Validate Map keys and values

Validates keys and values of a genuine native Map in insertion order using synchronous validation Steps or Pipelines. Returns a fresh native `Map<K, V>`, with K and V inferred from their respective child outputs. Keys can be arbitrary JavaScript values; unlike record, numeric and string keys do not alias. Cross-realm Maps are accepted; fake prototypes and proxies without native collection internal slots are rejected. Subclass iterator overrides are ignored.

Entries are shallowly snapshotted before executing children. Mutating the source Map during validation does not change traversal or captured entry values; referenced objects are not cloned. This has linear up-front time and allocation even in fail-fast mode.

For each entry, the key runs before the value. Fail-fast skips the value on key failure; collect-all evaluates both. Collision checks occur only when both succeed. The first fully successful insertion owns a destination under native SameValueZero equality; later duplicates report duplicateTransformedKey. Issues prepend the original insertion index and the key or value role, including collisions at the key role. Failure never returns a partial Map.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { map, number, string } from 'stepweave/validation'

const v = createBuilder({ map, number, string })
const pipeline = v.map({ key: v.string()
	.transform(value => value.toUpperCase()), value: v.number() })
const result = pipeline.execute(new Map([['a', 1], ['b', 2]]))
```

## Factory signature

```ts
<const S extends PairShape>(shape: S, policy?: Policy | undefined): Step<unknown, Map<Output<ChildStep<S["key"]>>, Output<ChildStep<S["value"]>>>, Issues<Causes<Bound<MapContract, { K: Output<ChildStep<S["key"]>>; V: Output<ChildStep<S["value"]>>; C: IssueCause<ErrorOf<ChildStep<S["key"]>>> | IssueCause<ErrorOf<ChildStep<S["value"]>>>; }>>>, "sync", unknown, unknown>
```

## Own failures

- `notMap`: Expected Map
- `duplicateTransformedKey`: Duplicate transformed Map key

Child failures depend on the configured child Steps.
