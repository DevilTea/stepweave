# email

ASCII mailbox text

Practical ASCII dot-atom mailbox profile, local part 1–64 characters, total at most 254, ASCII hostname domain without root dot (single label allowed). No quoted local parts, domain literals, display names, SMTPUTF8, IDNA conversion or deliverability checks. Preserves the original string and its input type. Compose string() at an unknown-input boundary.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { email, string } from 'stepweave/validation'

const pipeline = createBuilder({ email, string })
	.string()
	.email()
const result = pipeline.execute('a@localhost')
```

## Factory signature

```ts
(): DependentStep<EmailContract, "sync">
```

## Own failures

- `notEmail`: Expected ascii mailbox text
