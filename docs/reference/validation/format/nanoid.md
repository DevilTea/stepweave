# nanoid

Nano ID default alphabet text

Nonempty string using the default Nano ID alphabet. No fixed length; compose length(21) for the default size. Does not guarantee randomness, uniqueness, origin or custom alphabet compatibility. Preserves the original string and its input type. Compose string() at an unknown-input boundary.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { nanoid, string } from 'stepweave/validation'

const pipeline = createBuilder({ nanoid, string })
	.string()
	.nanoid()
const result = pipeline.execute('a')
```

## Factory signature

```ts
(): DependentStep<NanoidContract, "sync">
```

## Own failures

- `notNanoid`: Expected nano id default alphabet text
