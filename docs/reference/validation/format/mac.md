# mac

48-bit MAC address text

Six case-insensitive hexadecimal octets separated consistently by colons or hyphens. Mixed separators, compact/dotted spellings and EUI-64 are rejected. Does not verify OUI registration or address scope. Preserves the original string and its input type. Compose string() at an unknown-input boundary.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { mac, string } from 'stepweave/validation'

const pipeline = createBuilder({ mac, string })
	.string()
	.mac()
const result = pipeline.execute('00:1A:2B:3C:4D:5E')
```

## Factory signature

```ts
(): DependentStep<MacContract, "sync">
```

## Own failures

- `notMac`: Expected 48-bit mac address text
