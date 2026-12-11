# uuid

UUID text

Case-insensitive hyphenated UUID with version nibble 1–8 and RFC variant nibble 8, 9, a or b, plus nil and max UUIDs. Version 2 is retained as a syntactic profile. Does not establish generation semantics or uniqueness. Preserves the original string and its input type. Compose string() at an unknown-input boundary.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { string, uuid } from 'stepweave/validation'

const pipeline = createBuilder({ uuid, string })
	.string()
	.uuid()
const result = pipeline.execute('123e4567-e89b-12d3-a456-426614174000')
```

## Factory signature

```ts
(): DependentStep<UuidContract, "sync">
```

## Own failures

- `notUuid`: Expected uuid text
