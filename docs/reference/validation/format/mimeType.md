# mimeType

MIME type/subtype essence matching

Matches the type/subtype essence of a receiver with a string type property (e.g. Blob, File or a typed object). Supply one or more exact type/subtype or type/* patterns; normalize case, snapshot configuration and reject invalid or empty patterns at configuration. Reads actual type once, compares valid tokens before the first semicolon, and ignores parameter tails in both exact and wildcard matching. Rejects malformed essence or wildcards in actual values. No sniffing, parameter validation, IANA registration or HTTP Accept negotiation. Preserves receiver identity and type.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { mimeType } from 'stepweave/validation'

const pipeline = createBuilder({ mimeType })
	.input<{ type: string, name: string }>()
	.mimeType('image/*', 'application/pdf')
const result = pipeline.execute({ type: 'image/png', name: 'photo.png' })
```

## Factory signature

```ts
(patterns_0: string, ...patterns: string[]): DependentStep<MimeContract, "sync">
```

## Own failures

- `notMimeType`: Expected matching MIME type
