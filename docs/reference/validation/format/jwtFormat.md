# jwtFormat

Compact JWS JWT format only; not authentication

**Format only: never use as authentication or signature verification.** Three canonical unpadded Base64URL segments, nonempty UTF-8 JSON object header and claims, own nonempty string alg, b64 absent or true, and signature empty exactly for alg none. Rejects BOM, invalid UTF-8 and five-segment JWE. Accepts structurally well-formed forged, expired, unknown-algorithm and unsecured tokens; native JSON duplicate-member behavior applies. Preserves input text and type. Requires atob and fatal TextDecoder at configuration; missing platform throws TypeError. No crypto, network or claim verification.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { jwtFormat, string } from 'stepweave/validation'

const pipeline = createBuilder({ jwtFormat, string })
	.string()
	.jwtFormat()
const result = pipeline.execute('eyJhbGciOiJub25lIn0.e30.')
```

## Factory signature

```ts
(): DependentStep<JwtContract, "sync">
```

## Own failures

- `notJwtFormat`: Expected compact JWT format
