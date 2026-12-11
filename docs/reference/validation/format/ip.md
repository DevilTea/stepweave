# ip

IPv4 or IPv6 address text

Bare IPv4 or IPv6 address text, optionally restricted to version 4 or 6. IPv4 forbids leading zeros; IPv6 permits one compression marker and an embedded IPv4 tail. No zones, brackets, CIDR, ports, reachability or canonical notation requirement. Preserves input type and text. Invalid version configuration throws TypeError.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { ip, string } from 'stepweave/validation'

const pipeline = createBuilder({ ip, string })
	.string()
	.ip(6)
const result = pipeline.execute('::1')
```

## Factory signature

```ts
<const A extends [version?: 4 | 6 | undefined]>(...params: A): DependentStep<AtArgs<IpContract, A>, "sync">
```

## Own failures

- `notIp`: Expected IP address of configured version
