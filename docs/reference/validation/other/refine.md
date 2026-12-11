# refine

Predicate refinement

Checks a synchronous predicate against the current value. True preserves the original value and exact input type, or narrows the type when the callback is a TypeScript type guard. False reports `predicateFailed` with the original value. The predicate is retained by reference in Definition params. Non-callable configuration or a nonboolean return throws TypeError; callback exceptions propagate. Type guards are trusted TypeScript declarations, not runtime proofs. For multiple domain-specific failure codes, use a contract-first validation factory.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { refine } from 'stepweave/validation'

const v = createBuilder({ refine })
const pipeline = v.input<string | number>()
	.refine(value => typeof value === 'string')
const result = pipeline.execute('hello')
```

## Factory signature

```ts
<I, O extends I>(predicate: (value: I) => value is O): Step<I, O, Issues<{ readonly code: "predicateFailed"; readonly payload: { value: I; }; }>, "sync", unknown, unknown>
<I>(predicate: (value: I) => boolean): Step<I, I, Issues<{ readonly code: "predicateFailed"; readonly payload: { value: I; }; }>, "sync", unknown, unknown>
```

## Own failures

- `predicateFailed`: Predicate returned false
