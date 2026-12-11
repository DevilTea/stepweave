# hex

Hexadecimal digit text

Nonempty ASCII hexadecimal digits, case insensitive. Does not require an even length or accept a 0x prefix; this is a digit-string check, not a byte decoder. Preserves the original string and its input type. Compose string() at an unknown-input boundary.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { hex, string } from 'stepweave/validation'

const pipeline = createBuilder({ hex, string })
	.string()
	.hex()
const result = pipeline.execute('f')
```

## Factory signature

```ts
(): DependentStep<HexContract, "sync">
```

## Own failures

- `notHex`: Expected hexadecimal digit text
