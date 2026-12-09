# matches

Pattern matching

Matches a string against a private RegExp compiled once from a snapshot of the configured pattern's source and flags. Definition.params stores the two normalized strings; the original RegExp is not retained or mutated. Every execution starts at lastIndex zero, retaining native global/sticky semantics and search (not implicit anchoring). Failure records value, source and flags. Non-RegExp arguments (including cross-realm RegExp instances) throw TypeError at configuration. Syntax errors from captured invalid source/flags propagate. Native regex runtime cost applies; no automatic protection against pathological patterns.

**Execution mode:** sync

## Usage

```ts
import { createPipeline } from 'stepweave'
import { matches } from 'stepweave/validation'

const step = matches(/^he/i)
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const value = 'Hello'
const result = pipeline.execute(value)
```

## Factory signature

```ts
(pattern: RegExp): DependentStep<MatchContract, "sync">
```

## Own failures

- `notMatches`: Pattern mismatch
