# Stepweave

Typed, inspectable Result pipelines for TypeScript.

Stepweave is a general-purpose extensible pipeline library. Validation is one application of its core, not a requirement for using it.

**Development status:** First built-in migration pass complete. Stepweave is not yet released on npm; release readiness and the supported compatibility contract are under review.

## Usage

```ts
import { createBuilder } from 'stepweave'
import { toUppercase, trim } from 'stepweave/steps'
import { minLength, string } from 'stepweave/validation'

const pipeline = createBuilder({ string, trim, minLength, toUppercase })
	.string()
	.trim()
	.minLength(3)
	.toUppercase()

pipeline.execute(' hello ') // { ok: true, value: 'HELLO' }
```

See the [package README](packages/stepweave/README.md) for authoring, registration, Definition ownership and adapter examples. See the [migration roadmap](design/migration.md) for intentional differences from Valchecker.

## Development

Use Node.js 24 LTS and pnpm 10.34.4 for development. Node 22 is a packed runtime compatibility target.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm docs:dev
```

When adding a Step:

```sh
pnpm new:step steps text myStep
# Implement the generated Step, test, example and narrative.
pnpm catalog:generate
pnpm build
pnpm docs:generate
pnpm check
```

The source inventory generates static named exports, Markdown reference pages, sidebar and machine-readable catalog. Step examples and handwritten TypeScript examples in the README and guide compile and run against the exact packed package. See [AGENTS.md](AGENTS.md) for development instructions.

Engineering checks: `pnpm test:coverage`, `pnpm test:scalability`, `pnpm test:bundle` (build first for the public package checks). Run `pnpm bench:runtime` separately on a quiet machine after building. See [engineering baselines](design/engineering-baseline.md) for scenarios, reports and their limitations.

## Design and provenance

- [Accepted architecture and engineering decisions](design/decisions.md)
- [Migration and current roadmap](design/migration.md)
- [Historical design discussion in DevilTea Labs](https://github.com/DevilTea/deviltea-labs/discussions/106)

MIT License.
