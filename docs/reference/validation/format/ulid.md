# ulid

ULID text

Exactly 26 case-insensitive Crockford Base32 characters. First digit 0–7 prevents 128-bit overflow. Does not validate timestamp age or identifier origin. Preserves the original string and its input type. Compose string() at an unknown-input boundary.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { string, ulid } from 'stepweave/validation'

const pipeline = createBuilder({ ulid, string })
	.string()
	.ulid()
const result = pipeline.execute('7ZZZZZZZZZZZZZZZZZZZZZZZZZ')
```

## Factory signature

```ts
(): DependentStep<UlidContract, "sync">
```

## Own failures

- `notUlid`: Expected ulid text
