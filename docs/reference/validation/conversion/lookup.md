# lookup

Look up a primitive value in a finite mapping.

A nonempty mapping of primitive input/output pairs. Uses Object.is equality, including NaN equality and distinct positive and negative zero. Every pair is copied and frozen at configuration. Empty, malformed or duplicate-key mappings throw TypeError. Repeated outputs and explicit undefined outputs are supported. A missing key emits unmappedValue with the original input and configured keys. Output inference conservatively considers overlap of the current input type and each key type; neither a matching type nor a broad key guarantees runtime success. Use pipeline recovery for a fallback.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { lookup } from 'stepweave/validation'

const v = createBuilder({ lookup })
const pipeline = v.lookup(['yes', true], ['Y', true], ['no', false], ['N', false])
const result = pipeline.execute('Y')
```

## Factory signature

```ts
<const A extends [first: Pair, ...rest: Pair[]]>(...params: A): DependentStep<AtArgs<LookupContract, A>, "sync">
```

## Own failures

- `unmappedValue`: No configured key matches the input
