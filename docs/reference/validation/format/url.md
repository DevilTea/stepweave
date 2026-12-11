# url

Parseable absolute URL with allowed protocol

Uses the platform WHATWG URL parser with no base, default protocols http and https. Supply positional protocol names without colon; names are normalized to lowercase and snapshotted. Native recoverable forms, Unicode hosts, credentials and surrounding ASCII whitespace are accepted when parseable and allowed. Feature-detect URL.parse, falling back to the constructor; unavailable platform or invalid protocol configuration throws TypeError. No relative references, URL safety policy, fetch or normalization output. Preserves input text and type.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { string, url } from 'stepweave/validation'

const pipeline = createBuilder({ string, url })
	.string()
	.url('https', 'ftp')
const result = pipeline.execute('https:example.com')
```

## Factory signature

```ts
(...protocols: string[]): DependentStep<UrlContract, "sync">
```

## Own failures

- `notUrl`: Expected URL with allowed protocol
