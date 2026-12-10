# parseBigint

Parse nonblank text with native BigInt grammar.

Rejects empty and whitespace-only strings, otherwise uses native BigInt string grammar. Allows leading zeros, surrounding whitespace, signed decimal and unsigned radix forms; rejects fractions, exponent syntax, signed radix forms and numeric separators.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { parseBigint } from 'stepweave/validation'

const v = createBuilder({ parseBigint })
const pipeline = v.input<string>()
	.parseBigint()
const result = pipeline.execute('0xff')
```

## Factory signature

```ts
(): DependentStep<Contract$6, "sync">
```

## Own failures

- `invalidBigintText`: Invalid bigint text
