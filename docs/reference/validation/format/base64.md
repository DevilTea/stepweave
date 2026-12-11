# base64

Canonical padded Base64 text

Standard RFC 4648 alphabet with exactly the required padding, zero unused terminal bits and no whitespace. Empty string is valid. Rejects decodable but noncanonical text. Does not decode the input. Preserves the original string and its input type. Compose string() at an unknown-input boundary.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { base64, string } from 'stepweave/validation'

const pipeline = createBuilder({ base64, string })
	.string()
	.base64()
const result = pipeline.execute('Zg==')
```

## Factory signature

```ts
(): DependentStep<Base64Contract, "sync">
```

## Own failures

- `notBase64`: Expected canonical padded base64 text
