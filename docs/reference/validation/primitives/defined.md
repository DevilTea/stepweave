# defined

Defined

Rejects only undefined. Preserves null, falsy values, object identity and the current input type minus undefined.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { defined } from 'stepweave/validation'

const v = createBuilder({ defined })
const pipeline = v.defined()
const result = pipeline.execute(null)
```

## Factory signature

```ts
(): DependentStep<DefinedContract, "sync">
```

## Own failures

- `notDefined`: Expected defined
