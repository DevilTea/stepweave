# isoTime

Clock time text

HH:MM:SS with optional decimal fraction using dot or comma. Accepts 24:00:00 with an optional all-zero fraction. No leap seconds or timezone suffix. Preserves the original string and its input type. Compose string() at an unknown-input boundary.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { isoTime, string } from 'stepweave/validation'

const pipeline = createBuilder({ isoTime, string })
	.string()
	.isoTime()
const result = pipeline.execute('00:00:00')
```

## Factory signature

```ts
(): DependentStep<IsoTimeContract, "sync">
```

## Own failures

- `notIsoTime`: Expected clock time text
