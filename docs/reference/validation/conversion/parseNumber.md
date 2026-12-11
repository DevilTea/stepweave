# parseNumber

Parse nonblank text into a finite number.

Rejects empty and whitespace-only strings. Uses native Number on the complete text and requires a finite result. Native bases, surrounding whitespace, decimal points and exponents are permitted; no safe-integer or precision guarantee.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { parseNumber } from 'stepweave/validation'

const v = createBuilder({ parseNumber })
const pipeline = v.input<string>()
	.parseNumber()
const result = pipeline.execute('0xff')
```

## Factory signature

```ts
(): DependentStep<Contract$4, "sync">
```

## Own failures

- `invalidNumberText`: Invalid number text
