# normalize

Normalize Unicode text.

Uses native Unicode normalization. Accepts NFC (the default), NFD, NFKC or NFKD as the optional positional argument. The compatibility forms may change compatibility characters such as ligatures. Invalid forms throw TypeError during configuration, not a declared Result failure.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { normalize } from 'stepweave/steps'

const pipeline = createBuilder({ normalize })
	.input<string>()
	.normalize('NFC')
const result = pipeline.execute('e\u0301')
```

## Factory signature

```ts
(form?: Form | undefined): Step<string, string, never, "sync", unknown, unknown>
```

## Own failures

No declared own failures.
