# base64Url

Canonical unpadded Base64url text

RFC 4648 URL-safe alphabet in the unpadded profile, zero unused terminal bits and no whitespace. Empty string is valid. Padded text is deliberately rejected. Does not decode the input. Preserves the original string and its input type. Compose string() at an unknown-input boundary.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { base64Url, string } from 'stepweave/validation'

const pipeline = createBuilder({ base64Url, string })
	.string()
	.base64Url()
const result = pipeline.execute('Zg')
```

## Factory signature

```ts
(): DependentStep<Base64UrlContract, "sync">
```

## Own failures

- `notBase64Url`: Expected canonical unpadded base64url text
