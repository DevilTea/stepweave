# file

Validate a platform File.

Uses the platform's File.prototype.name getter as a brand check. Preserves the original input on success. Rejects plain objects and prototype lookalikes that the native getter rejects. A plain Blob is not a File.

If the corresponding global constructor or getter is unavailable, returns notFile. Proxy and cross-realm behavior follows the platform getter; no universal behavior is promised across implementations. Output is the ambient platform File type when available, and unknown otherwise, so importing unrelated validation Steps does not require DOM or Node ambient types.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { file } from 'stepweave/validation'

const value = new File(['hello'], 'hello.txt')
const pipeline = createBuilder({ file })
	.file()
const result = pipeline.execute(value)
```

## Factory signature

```ts
(): Step<unknown, File, Issues<{ readonly code: "notFile"; readonly payload: { value: unknown; }; }>, "sync", unknown, unknown>
```

## Own failures

- `notFile`: Expected File
