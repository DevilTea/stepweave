# json

Validate native JSON text without changing it.

Validates a string using native JSON.parse without changing its contents or subtype. Accepts JSON primitives, objects, arrays and surrounding JSON whitespace. Parse errors produce invalidJSON with the original string and caught error. No validation of the decoded structure, finite number range, duplicate keys or precision is implied.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { json, string } from 'stepweave/validation'

const v = createBuilder({ string, json })
const pipeline = v.string()
	.json()
const result = pipeline.execute(' {"name":"Ada"} ')
```

## Factory signature

```ts
(): DependentStep<JSONContract, "sync">
```

## Own failures

- `invalidJSON`: JSON parsing failed
