# Template literal grammar (TL1–TL3 candidate; not accepted)

Reference: Valchecker revision 38a7163, templateLiteral and template-literal-part.
Legacy accepts interpolatable primitives and bare schema factories by means of
private construction metadata. Refined chains are rejected at runtime even if
their outputs satisfy the type-level constraint. It expands a union cross-product
(up to 10,000 members), then follows the checker's leftmost delimiter algorithm.

Current Stepweave separates executable pipelines from immutable Definition data.
A pipeline's output type does not prove that its runtime behavior is a lexical
grammar: number() consumes a number, parseNumber() converts a string, and
string().trim() can change input. Inferring grammar from arbitrary terminal
output or from an operation name would silently discard validation semantics.

## Candidate surface

```ts
import { templateLiteral, templatePart } from 'stepweave/validation'

v.templateLiteral(['ID-', templatePart.number])
// Output: \`ID-\${number}\`
v.templateLiteral([templatePart.number, ['px', 'em', 'rem']])
// Output: \`\${number}px\` | \`\${number}em\` | \`\${number}rem\`
v.templateLiteral([['a', 'b'], '-', [1, 2]])
// Output: 'a-1' | 'a-2' | 'b-1' | 'b-2'
v.input<'12px' | 'bad'>().templateLiteral([templatePart.number, 'px'])
// Output: '12px'
```

- TL1: prefer a single explicit, immutable grammar DSL (primitive literals,
  frozen templatePart.string/number/bigint/boolean descriptors, nonempty flat
  alternatives) rather than accepting Pipeline as a grammar. A nested grammar
  can be reused by spreading a readonly parts tuple; arbitrary nested arrays,
  callbacks, options, and schema metadata protocols are deferred. Snapshot
  declarative grammar into Definition; accept unknown input, return the same
  string on success, report notTemplateLiteral with value and rendered template
  on failure. Empty parts describe the empty string. Symbol and nonfinite
  numeric literals are excluded; reject malformed/sparse configurations.
- TL2: match TypeScript's lexical rules, not the native conversion or parse
  APIs, and do not use ordinary regex concatenation to approximate adjacency.
  In particular a number placeholder accepts nonempty whitespace, whereas
  parseNumber rejects blank text; a bigint placeholder accepts negative radix
  syntax but rejects +1 and leading-zero decimal syntax, unlike native BigInt.
  Use leftmost literal delimiters, with no backtracking.
- TL3: initially limit grammars to at most one open string/number/bigint
  placeholder per region between nonempty literal delimiters (including every
  alternative). Boolean placeholders are finite literal choices. Reject
  unsupported adjacent open placeholders rather than silently promising parity.
  This is a deliberate initial subset, not the full legacy surface. Keep a
  construction-time expansion budget and require differential compiler tests;
  exact limit and internal representation remain implementation details.
  Revisit unrestricted adjacency only after resolving normalization consistency.

## Experiments

- Run `node design/experiments/template-literal-grammar.mjs`. It checks 216
  membership decisions for six shapes against the installed compiler's type
  checker (TypeScript 6.0.3); all matched the candidate numeric, bigint and
  leftmost/one-character matcher functions. This is a targeted probe, not
  exhaustive grammar equivalence or a production matcher.
- Copy `design/experiments/template-literal-type.ts.txt` into
  `packages/stepweave/test/consumers/.template-probe.mts`; run
  `pnpm exec tsc --ignoreConfig --strict --exactOptionalPropertyTypes --noUncheckedIndexedAccess --target es2022 --module esnext --moduleResolution bundler --skipLibCheck --noEmit packages/stepweave/test/consumers/.template-probe.mts`;
  remove the temporary file. This contract-first inference-only factory (always
  fails at runtime) compiled successfully, including exact union expansion,
  contextual narrowing, empty input, conservative dynamic array output, and
  rejection of symbol, empty alternatives, and ordinary Pipeline.
- Important counterexample: recursive type construction
  Build<[number, string, string]> performs suffix normalization and produces
  the equivalent of the two-placeholder type number/string. Its inferred
  output accepts the string "1". The direct flat three-placeholder compiler
  type number/string/string rejects "1". A flat runtime matcher paired with
  recursive type construction therefore cannot claim exact equivalence.
  The type probe includes both assertions. Legacy uses that same recursive
  construction pattern and a flat runtime representation; its exact-parity
  claim should not be imported without correction.
- Installed compiler source confirms the nonempty finite Number check,
  token scanner-based bigint grammar and UTF-16 one-character adjacency
  rules. No dependency on TypeScript is required at runtime. Version drift
  remains a compatibility risk; compiler differential testing should guard it.

The prototype does not implement configuration validation, freezing, rendering,
expansion limits or a production matching algorithm. TL1–TL3 require user
acceptance before expanding production behavior.
