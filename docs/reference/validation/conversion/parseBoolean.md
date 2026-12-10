# parseBoolean

Parse exactly true or false text.

Accepts exactly the strings 'true' and 'false'. Case, whitespace and other representations are not normalized; compose trim or case conversion explicitly if desired.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { parseBoolean } from 'stepweave/validation'

const v = createBuilder({ parseBoolean })
const pipeline = v.input<string>()
	.parseBoolean()
const result = pipeline.execute('false')
```

## Factory signature

```ts
(): DependentStep<Contract$5, "sync">
```

## Own failures

- `invalidBooleanText`: Invalid boolean text
