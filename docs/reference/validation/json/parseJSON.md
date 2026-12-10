# parseJSON

Parse native JSON text into a JavaScript value.

Uses native JSON.parse without a reviver. The result is JSONValue (recursive JSON primitives, arrays and string-keyed objects), not an unchecked caller-supplied generic. Compose with other validation steps to check the decoded structure. Native number rounding, overflow to Infinity, duplicate member handling and negative zero apply. Parse errors preserve the original string and caught error.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { object, parseJSON, string } from 'stepweave/validation'

const v = createBuilder({ string, parseJSON, object })
const parser = v.string()
	.parseJSON()
const pipeline = parser.object({ name: v.string() })
const result = pipeline.execute('{"name":"Ada"}')
```

## Factory signature

```ts
(): DependentStep<ParseJSONContract, "sync">
```

## Own failures

- `invalidJSON`: JSON parsing failed
