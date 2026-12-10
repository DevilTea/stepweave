# hasValue

Has value

Scans the input's values() iterable once, stopping at the first SameValueZero match (including NaN and signed zeros; objects compare by identity). Works for finite values-capable collections such as Map, Set, arrays and typed arrays. Unlike has, the search is intentionally any type, since values() produces elements rather than accepting an operand. Does not allocate an intermediate array or change the input. Iterator exceptions propagate; callers should provide finite iterables.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { hasValue } from 'stepweave/validation'

const v = createBuilder({ hasValue })
const pipeline = v.input<Map<string, number>>()
	.hasValue(2)
const value = new Map([['id', 2]])
const result = pipeline.execute(value)
```

## Factory signature

```ts
<const A extends [expected: unknown]>(...params: A): DependentStep<AtArgs<HasValue, A>, "sync">
```

## Own failures

- `notHasValue`: Value not present
