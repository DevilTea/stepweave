# hostname

ASCII hostname text

ASCII host-label profile with 1–63 characters per label, alphanumeric endpoints, interior hyphens, non-all-numeric final label and at most 253 characters excluding an optional final root dot. No DNS lookup, IDNA conversion or IP literal acceptance. Preserves the original string and its input type. Compose string() at an unknown-input boundary.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { hostname, string } from 'stepweave/validation'

const pipeline = createBuilder({ hostname, string })
	.string()
	.hostname()
const result = pipeline.execute('localhost')
```

## Factory signature

```ts
(): DependentStep<HostnameContract, "sync">
```

## Own failures

- `notHostname`: Expected ascii hostname text
