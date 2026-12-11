# Finite value lookup (VL1–VL3 accepted 2026-12-11)

Legacy reference: Valchecker 38a7163 toMappedBoolean, which snapshots two
arrays of string/number/bigint values, rejects overlap and uses SameValueZero
sets. The data-driven operation is not intrinsically boolean-specific.
Stepweave literal/oneOf already use Object.is equality.

## Candidate

```ts
v.lookup(['yes', true], ['Y', true], ['no', false])
v.lookup([200, 'ok'], [404, 'not-found'])
v.input<'Y'>()
	.lookup(['Y', true], ['N', false])
// Output: true
```

- VL1: sync validation factory named lookup, nonempty variadic readonly
  primitive pairs [input, output]. Accept unknown input and return the
  selected primitive without coercion or callback invocation. Support every
  JS primitive on either side (including undefined, symbol, NaN and signed
  zero); distinguish missing lookup from matched undefined. Arbitrary object
  targets are deferred: reference ownership, mutation, metadata and
  cross-run identity would require a separate contract. A caller can already
  use transform for these cases.
- VL2: Object.is key equality to match literal and oneOf, deliberately distinct
  from legacy SameValueZero for signed zero. Duplicate input keys, including
  duplicates with the same output, and malformed/empty configuration throw
  TypeError. Repeated output values are allowed. Snapshot every pair (not the
  caller's mutable array) in the Definition and runtime; the established
  normalized factory adapter can provide this. On miss, project
  unmappedValue { value, expectedValues } with original current input and
  a readonly snapshot of input keys. No fallback argument; recovery is
  already composable in core.
- VL3: infer output through overlap of current input and each configured
  key's type, using a distributive row conditional and a conservative
  intersection check. Unknown input yields all mapped output types; a
  known literal may narrow to exactly one output. Disjoint inputs yield
  never for success, with failure retained. Broad keys and numeric signed
  zero remain conservatively represented by TypeScript's available types;
  no claims of exhaustiveness or guaranteed success. Keep the same
  approach for direct factory and fluent registration; no Core API change.

## Evidence

Copy `design/experiments/value-lookup-consumer.ts.txt` into a temporary
.mts file under packages/stepweave/test after build, compile using
`pnpm exec tsc --ignoreConfig --strict --exactOptionalPropertyTypes --noUncheckedIndexedAccess --target es2022 --module nodenext --noEmit <file>`,
then run `node <file>` and remove the temporary file.

The probe compiled and executed on Node 24.20.0: exact boolean/undefined
root output, literal narrowing, exclusion of disjoint typed input, numeric
signed-zero and NaN dispatch, impossible-success output never, nested object
composition and typed failure payload. The probe does not yet implement
configuration rejection or Definition pair snapshots. These are required
before any production factory is completed. A separate 200-row literal table also inferred the exact output 199 and executed successfully. VL1–VL3 subsequently accepted; see decisions.md for the canonical contract.
