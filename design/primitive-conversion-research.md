# Primitive conversion research (PCV1–PCV4 accepted 2026-12-10)

Legacy baseline: Valchecker 38a7163, toNumber, toBigint, toBoolean, toString,
toSafeNumber, toDate, toMappedBoolean, looseNumber, looseBigint, looseBoolean.
Existing Stepweave number accepts all JS numbers including NaN and Infinity;
finite and safeInteger are distinct validation steps. Date validates genuine
and valid Date. No public conversion factories are added by this research.

## Evidence

Run `node design/experiments/primitive-conversion.mjs` (native probes and
installed TypeScript checker comparisons). The independent consumer probe
`design/experiments/primitive-conversion-consumer.ts.txt` compiles when copied
to a temporary .mts file in packages/stepweave/test after pnpm build:
`pnpm exec tsc --ignoreConfig --strict --target es2022 --module nodenext --noEmit <file>`
and `node <file>`.

- Number('') and Number(null) return 0, Number('bad') returns NaN, Number('1e400')
  returns Infinity; converting 9007199254740993n loses precision. Boolean('false')
  and Boolean([]) return true. BigInt('') is 0n; BigInt(1.5) throws.
- String(value) is distinct from value.toString(): supports null/undefined
  and primitive symbols, uses conversion hooks, and guarantees a primitive
  string on successful native conversion. Legacy toString calls the instance
  method and forwards optional radix, which can return a non-string at runtime
  in untyped input. Numeric radix overload is useful without that generic hook.
- The arguments-dependent contract probe supports toString() on unknown and
  toString(radix) on number/bigint only; checks root registration, chaining,
  alias and scoped register. Without registration the TS Object.toString
  model still exposes a phantom method on the null-prototype root and pipeline.
  This is an existing general TS Object-model discrepancy, not created by the
  candidate factory. Registered calls infer and execute correctly.
- TypeScript template grammar is distinct: the checker accepts whitespace-only
  string as a number template segment, negative radix as a bigint template
  segment even though BigInt('-0x10') throws, and rejects '01' as bigint even
  though BigInt('01') accepts it. Keep template grammar independent of parser
  policies. Do not infer literal outputs from template inference alone.
- Native Date yields Invalid Date for invalid string or out-of-TimeClip range;
  may normalize calendar overflow (2024-02-30 to March 1 in Node). String
  parsing outside standard forms can depend on host. Epoch numbers are
  milliseconds and fractional milliseconds are truncated.
- Bigint safe bounds agree with Number.isSafeInteger(Number(value)) at tested
  boundaries; checking original bigint instead preserves original payload.
  It does not recover precision previously lost in a number input.

## Candidates (subsequently accepted)

- PCV1: native conversion toNumber(), toBigint(), toBoolean(), toString().
  Unknown input, retain native output semantics, no implicit parsing, validity,
  or precision policy. Allow already-target-typed receivers (do not hide
  methods just because redundant). Fallible native conversions declare
  conversionFailed { value, error } using Validation Failure Projection;
  no-failure truthiness conversion under steps. toString(radix) is a numeric
  alternative overload with number/bigint input and integer radix 2..36,
  invalid config throws TypeError, native numeric formatting on valid config.
  The production implementation should use numeric intrinsics rather than
  dispatch on arbitrary instances. No premature literal output inference.
- PCV2: toDate() accepts string | number and returns native Date, including
  Invalid Date. Existing date() is the distinct valid-date boundary. No
  implicit local calendar or timezone normalization beyond native behavior.
  Native Date constructor is nonthrowing for supported primitive inputs;
  use no-failure steps domain. A valid-date parser remains separate if needed.
- PCV3: parseNumber() and parseBigint() are string-input operations, reject
  blank (trimmed empty) input, use Number and BigInt respectively, require
  finite number for parseNumber and successful native conversion for
  parseBigint; do not claim decimal-only, safe integer or TS template grammar.
  parseBoolean() accepts exactly 'true'/'false', no implicit case or trimming.
  All use structured invalidNumberText, invalidBigintText, invalidBooleanText
  with original input. These can compose with union for existing target types.
- PCV4: retain a dedicated toSafeNumber() for bigint, checking original
  bigint bounds with outOfSafeIntegerRange. Defer mapped boolean as a potential
  general value mapping Step; do not introduce new loose aliases when union
  plus parser covers the use case. Keep template-literal checker compatibility
  independent from these native conversion and semantic parsing contracts.

PCV1–PCV4 were subsequently accepted; see decisions.md for the canonical contract.
