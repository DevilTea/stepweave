# record

Validate record keys and values

Validates own enumerable string and symbol keys and their corresponding values using two synchronous validation children. Both children may be configured Steps or Pipelines. Outputs a fresh ordinary object with own data properties, including safely defined `__proto__` properties. Arrays, null and non-objects fail before visiting children.

The output type is exactly `Record<K, V>`, where K and V are the respective child outputs. Open key domains (string, number, symbol, template-literal index patterns) do not imply required properties. Every finite required output key must be populated; terminal literal/oneOf evidence can supply the complete domain automatically when it matches the actual key output. Otherwise provide a concrete exhaustive `requiredKeys` tuple for finite domains, including the finite part of mixed domains. The optional property must be either omitted or supplied as an exhaustive tuple, not dynamically optional. A union of alternative configuration objects is rejected conservatively because each alternative can have a different required domain. The witness is captured at configuration and included in Definition evidence in canonical form; raw params retain their usual reference semantics. The key pipeline still runs for every source entry.

Source keys are JavaScript string or symbol property names, even when written as numbers. Numeric output keys canonicalize to strings; symbols retain identity. Numeric/string aliases share the same destination. The first fully successful insertion owns a destination; a later successful insertion to the same destination fails with duplicateTransformedKey. Key-child and collision Issues retain the original source key path and prepend record-key provenance. Value-child Issues retain the original source key path. Missing required destinations are reported at the destination path; inherited properties do not satisfy them.

Fail-fast stops at the first entry failure and otherwise visits missing destinations in witness order. Collect-all checks both key and value for each entry, appending missing destination Issues after entry Issues; a destination whose key was validated but value failed is not additionally reported as missing. No partial record can be returned as success.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { number, oneOf, record, string } from 'stepweave/validation'

const v = createBuilder({ number, oneOf, record, string })
const key = v.string()
	.transform(value => value.toLowerCase())
	.oneOf('a', 'b')
const pipeline = v.record({ key, value: v.number() })
const result = pipeline.execute({ A: 1, B: 2 })
```

## Factory signature

```ts
<const A extends [shape: RecordShape, policy?: Policy | undefined]>(...params: A & (0 extends 1 & ([Witness<Extract<(readonly unknown[] & A)[0], RecordShape>>] extends [never] ? false : true) ? never : [[Witness<Extract<(readonly unknown[] & A)[0], RecordShape>>] extends [never] ? false : true] extends [never] ? never : [[Witness<Extract<(readonly unknown[] & A)[0], RecordShape>>] extends [never] ? false : true] extends [true] ? unknown : never)): Step<unknown, ShapeOutput<Extract<(readonly unknown[] & A)[0], RecordShape>>, Issues<Causes<AtArgs<RecordContract, A>>>, "sync", { readonly kind: "local"; readonly terminal: RecordEvidence; }, unknown>
```

## Own failures

- `notObject`: Expected a non-array object
- `missingKey`: Missing record key
- `duplicateTransformedKey`: Duplicate transformed record key

Child failures depend on the configured child Steps.
