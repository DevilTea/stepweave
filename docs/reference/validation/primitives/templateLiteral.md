# templateLiteral

Match a TypeScript template literal grammar.

Accepts a readonly array of interpolatable primitive literals, explicit templatePart.string/number/bigint/boolean slots, or nonempty flat alternative arrays. All configuration is snapshotted; malformed, sparse, symbol and nonfinite configurations throw TypeError. Empty parts match only the empty string. Use readonly tuple spread to compose grammars.

Matches TypeScript's flat template literal semantics: adjacent open slots consume one UTF-16 code unit except the last, nonempty intervening literals use the first matching delimiter without backtracking, and an all-string template without literal text simplifies to string. Number slots accept nonempty finite Number text, including nonempty whitespace; bigint slots accept signed decimal or radix text without plus, separators, leading decimal zeros or an n suffix. Neither slot is a conversion step.

Exact statically known grammar choices infer the corresponding template literal type; widened or dynamic configuration conservatively infers string, narrowed against the current input. A nonmatching value emits notTemplateLiteral with the original value and rendered template. Cross-product expansion is capped at 10,000 members after per-position choice reduction; over-budget configuration throws TypeError. Runtime has no TypeScript dependency.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { templateLiteral, templatePart } from 'stepweave/validation'

const v = createBuilder({ templateLiteral })
const pipeline = v.templateLiteral(['ID-', templatePart.number, ['px', 'em']])
const result = pipeline.execute('ID-42px')
```

## Factory signature

```ts
<const A extends [parts: readonly TemplatePart[]]>(...params: A): DependentStep<AtArgs<TemplateLiteralContract, A>, "sync">
```

## Own failures

- `notTemplateLiteral`: Value does not match the template literal grammar
