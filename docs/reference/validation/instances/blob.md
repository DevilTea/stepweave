# blob

Validate a platform Blob.

Uses the platform's Blob.prototype.size getter as a brand check. Preserves the original input on success. Rejects plain objects and prototype lookalikes that the native getter rejects. File is also accepted as Blob.

If the corresponding global constructor or getter is unavailable, returns notBlob. Proxy and cross-realm behavior follows the platform getter; no universal behavior is promised across implementations. Output is the ambient platform Blob type when available, and unknown otherwise, so importing unrelated validation Steps does not require DOM or Node ambient types.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { blob } from 'stepweave/validation'

const value = new Blob(['hello'])
const pipeline = createBuilder({ blob })
	.blob()
const result = pipeline.execute(value)
```

## Factory signature

```ts
(): Step<unknown, Blob, Issues<{ readonly code: "notBlob"; readonly payload: { value: unknown; }; }>, "sync", unknown, unknown>
```

## Own failures

- `notBlob`: Expected Blob
