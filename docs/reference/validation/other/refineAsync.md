# refineAsync

Async predicate refinement

Checks a predicate in an explicitly async pipeline. Awaits a boolean or PromiseLike boolean; true preserves the original value and input type, false reports `predicateFailed` with the original value. Async predicates do not narrow the output type. The callback is retained by reference in Definition params. Non-callable configuration or nonboolean results throw TypeError; callback exceptions and rejections propagate. There is no implicit async selection.

**Execution mode:** async

## Usage

```ts
import { createBuilder } from 'stepweave'
import { refineAsync } from 'stepweave/validation'

const v = createBuilder({ refineAsync })
const pipeline = v.async()
	.input<number>()
	.refineAsync(async value => value > 0)
const result = await pipeline.execute(1)
```

## Factory signature

```ts
<I>(predicate: (value: I) => boolean | PromiseLike<boolean>): Step<I, I, Issues<{ readonly code: "predicateFailed"; readonly payload: { value: I; }; }>, "async", unknown, unknown>
```

## Own failures

- `predicateFailed`: Predicate returned false
