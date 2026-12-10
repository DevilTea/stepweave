# stringifyJSON

Serialize a value with native JSON.stringify semantics.

Uses native JSON.stringify without a replacer or indentation. The operation retains native omission, null coercion, toJSON hooks and Raw JSON behavior where supported by the runtime. A root result of undefined emits unserializable; exceptions emit serializationFailed with the original input and caught error. No losslessness guarantee, implicit conversion of BigInt, custom raw JSON emulation or extra traversal.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { stringifyJSON } from 'stepweave/validation'

const v = createBuilder({ stringifyJSON })
const pipeline = v.stringifyJSON()
const result = pipeline.execute({ name: 'Ada', omitted: undefined })
```

## Factory signature

```ts
(): DependentStep<StringifyJSONContract, "sync">
```

## Own failures

- `unserializable`: JSON.stringify returned undefined
- `serializationFailed`: JSON.stringify threw an error
