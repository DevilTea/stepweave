# Template literal grammar (TL1–TL3 revised candidate)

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
// Output: `ID-${number}`
v.templateLiteral([templatePart.number, ['px', 'em', 'rem']])
// Output: `${number}px` | `${number}em` | `${number}rem`
v.templateLiteral([['a', 'b'], '-', [1, 2]])
// Output: 'a-1' | 'a-2' | 'b-1' | 'b-2'
v.input<'12px' | 'bad'>()
	.templateLiteral([templatePart.number, 'px'])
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
- TL3 (revised after user feedback): support adjacent open placeholders.
  Model a flat TypeScript template expression, not successive nested template
  expressions. Expand primitive unions before interpolation; preserve the
  individual combinations through type-level construction, and normalize at the
  final boundary. Runtime uses the same flat grammar without backtracking
  (adjacent placeholders consume one UTF-16 code unit except the last).
  A bounded expansion budget remains necessary for cross-product complexity;
  no special rejection of adjacent placeholders.
- Type precision boundary: a literal variable holding an unknown concrete
  value is not a placeholder. When a tuple or individual atom cannot be inferred
  as one specific grammar choice, conservatively infer string (intersected with
  the current input). The concrete snapshot still determines runtime matches.
  This avoids unsoundness caused by TS nonmonotonic adjacent-slot matching under
  widening; it is not a restriction on configuring the grammar.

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

## Flat expansion follow-up

The user preferred parity with TS expansion rather than deferring adjacency.
A type-only marker allows exact flat construction without recursive
normalization. Use a leading NUL sentinel, carry each interpolation
combination in a Box through a left-to-right tail-recursive accumulator,
and remove the first sentinel using template inference at the final boundary.
Boxing prevents early literal union reduction; the sentinel prevents all-string
collapse. The marker has no runtime representation and is not reserved in
user strings. No new Core API is required.

A concrete example previously unsupported:

```ts
v.templateLiteral([templatePart.number, templatePart.string, templatePart.string])
// Output: `${number}${string}${string}`
```

Run `node design/experiments/template-literal-expansion.mjs` for the
reproducible comparison. 1,890 grammars, 33 inputs per grammar, three
variants (recursive expansion control, flat compiler syntax and marker-based
flat construction), 187,110 membership comparisons total; all matched their
corresponding runtime prototype. The direct and marker-based flat variants
both matched the same flat runtime algorithm (62,370 comparisons each).
No syntactic or file-level semantic diagnostics. This is finite differential
evidence on TS 6.0.3, not proof against all inputs or future compiler releases.

Copy `design/experiments/template-literal-flat-type.ts.txt` into the same
scratch consumer path and run the typecheck above. The revised Contract-first
Fluent probe verifies exact inferred flat adjacency, literal/union expansion,
contextual narrowing, actual NUL-containing literal, dynamic arrays, widened
primitive/union/pattern/brand inputs and 200 consecutive placeholders.
It intentionally has no working runtime implementation.

The dynamic-literal issue is independent of marker construction:
TS checks that "-42px" belongs to the number-plus-literal-px template, but
rejects it from the adjacent number-plus-open-string template. A parameter
typed string can contain "px" at configuration time; using its broad type
as an open slot would be unsound. The conservative string output for
widened grammar choices avoids that issue without refusing runtime use.

Production work remains: configuration validation, immutable snapshot,
failure rendering, bounded expansion before materializing the product,
contract tests including packed consumers, and compatibility/scale
verification. The revised TL3 direction supersedes the original adjacency
restriction; the public factory is not yet implemented.
