# split

Split a string by a separator.

Uses native String splitting with a required string or same-realm RegExp separator and optional numeric limit. String separators yield string arrays; RegExp separators may include undefined for unmatched capturing groups. A union separator is conservatively typed as an array of string or undefined.

String separators split by UTF-16 code units when empty; Unicode RegExp flags can change that behavior. Native numeric limit semantics apply (including zero, negative and nonfinite numbers). A RegExp is snapshotted to immutable source and flags at configuration; neither caller state nor custom Symbol.split implementations are retained. Invalid configuration throws TypeError (or a native RegExp syntax error).

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { split } from 'stepweave/steps'

const pipeline = createBuilder({ split })
	.input<string>()
	.split(/(x)?b/)
const result = pipeline.execute('ab')
```

## Factory signature

```ts
<const A extends [separator: string | RegExp, limit?: number | undefined]>(...params: A): Step<string, SplitOutput<(readonly unknown[] & A)[0]>, never, "sync", unknown, unknown>
```

## Own failures

No declared own failures.
