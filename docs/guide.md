# Getting started

Build a pipeline from named factories.

```ts
import { createPipeline } from 'stepweave'
import { trim } from 'stepweave/steps'
import { minLength, string } from 'stepweave/validation'

const pipeline = createPipeline({
	mode: 'sync',
	steps: [string(), trim(), minLength(3)],
})
```

See the [machine-readable catalog](/catalog.json) and the generated reference.
