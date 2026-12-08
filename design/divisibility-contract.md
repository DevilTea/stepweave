# Divisibility contract research

Status: MO1 accepted 2026-12-08; the following research precedes implementation. Baselines: Stepweave main `e9bb25a`, Valchecker `38a71630495b4a0f23bcc04d501810cfcd9e7b6c`.

## Semantics

[JSON Schema 2020-12 validation §6.2.1](https://json-schema.org/draft/2020-12/json-schema-validation#section-6.2.1) requires a strictly positive numeric divisor and mathematical integer quotient. [§4.2](https://json-schema.org/draft/2020-12/json-schema-validation#section-4.2) imposes no numeric precision limit. ECMAScript Number is binary floating point: [Number remainder](https://tc39.es/ecma262/multipage/ecmascript-data-types-and-values.html#sec-numeric-types-number-remainder) uses the represented numerical operands. [Number toString](https://tc39.es/ecma262/multipage/ecmascript-data-types-and-values.html#sec-numeric-types-number-tostring) uses a shortest round-tripping significand. These are distinct number interpretations; neither arbitrarily reconstructs a decimal input token lost when it was parsed. [Ajv multipleOfPrecision](https://ajv.js.org/options.html#multipleofprecision) documents the limitations of rounded-quotient validation and an optional tolerance.

Compare five predicates for finite nonzero number divisors:

- **Binary exact:** native remainder is zero. Faithful to the stored IEEE-754 value; rejects familiar decimal literals such as 0.3 / 0.1.
- **Rounded quotient:** Number.isInteger(value / divisor). Invalid as an exact divisibility oracle; rounded large quotients look integral, and a tiny nonzero quotient may underflow to zero. Huge integer quotients may overflow.
- **Legacy:** Valchecker remainder or magnitude-scaled tolerance around a reconstructed multiple. The tolerance floor can accept tiny nonzero values and magnitude scaling can exceed the divisor spacing (see NR3).
- **Bounded approximate:** illustrative distance to the nearest multiple, using absolute remainder and a tolerance of 1e-12 * abs(divisor). It avoids tolerances wider than the interval but still deliberately accepts nearby nonmultiples, including a band around zero. It can reject decimal-looking multiples when binary error accumulates relative to the divisor. It is not exact decimal or exact binary validation and should not silently replace either.
- **Canonical decimal exact:** interpret each finite number's String(value) as a mathematical decimal, then test exact integer divisibility. No tolerance, no float division. The interpretation of an unsafe integer such as 1000000000000000100 differs from its exact binary integer (1000000000000000128), intentionally. The String interpretation is specified at the runtime, not source text, boundary.

| Value | Divisor | Binary exact | Quotient | Legacy | Bounded | Decimal exact |
| --- | --- | --- | --- | --- | --- | --- |
| 0.3 | 0.1 | false | false | true | true | true |
| 0.1 + 0.2 | 0.1 | false | false | true | true | false |
| 1e-16 | 1e-15 | false | false | true | false | false |
| 1e-18 | 1e-10 | false | false | true | false | false |
| 1e16 | 3 | false | false | true | false | false |
| 1e15 + 0.25 | 1 | false | false | true | false | false |
| Number.MIN_VALUE | 1 | false | false | true | true | false |
| 1000000000000000100 | 100 | false | true | true | false | true |
| 1000000000000000100 | 128 | true | true | true | true | false |
| Number.MAX_VALUE | 0.1 | false | false | false | false | true |
| Number.MIN_VALUE | Number.MAX_VALUE | false | true | true | true | false |
| 0 or -0 | 3 | true | true | true | true | true |
| NaN or either infinity | 1 | false | false | false | false | false |

## Reproducible evidence

Run `node design/experiments/multiple-of.mjs`. Seed 0x5EED1234. Independent fixed-scale decimal oracle converts all canonical decimal strings to BigInt multiples of 10^-324, using independently parsed strings and explicit zero padding. Independent binary oracle decodes the IEEE-754 bit pattern and represents each finite number as an integer multiple of 2^-1074. The prototype uses exponent differences and a safe-integer shortcut rather than either oracle's fixed scale. Both assert exact predicate agreement, not agreement with the other numeric interpretation.

Node 24.20.0 and 22.22.1 on Linux x86_64 yielded identical comparisons over 119,488 operand pairs (including 24 named boundaries). All five invalid number divisors were rejected by prototype construction.

The numbers below are disagreements against the **canonical decimal** oracle, as false accept / false reject. They are not correctness claims for a different contract.

| Dataset | Pairs | Decimal true | Binary | Quotient | Legacy | Bounded | Decimal candidate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Boundaries | 24 | 11 | 1/5 | 2/4 | 9/1 | 5/2 | 0/0 |
| Random IEEE-754 pairs | 20,000 | 0 | 0/0 | 9,230/0 | 14,503/0 | 9,765/0 | 0/0 |
| Safe integers | 20,000 | 10,003 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 |
| Near safe integer limit | 20,000 | 25 | 0/0 | 0/0 | 340/0 | 0/0 | 0/0 |
| Constructed decimal multiples | 19,778 | 19,753 | 0/19,188 | 0/5,207 | 25/0 | 0/853 | 0/0 |
| Next representable decimal neighbors | 19,778 | 0 | 6/0 | 3,003/0 | 19,778/0 | 13,170/0 | 0/0 |
| Constructed binary multiples | 19,908 | 2,531 | 17,377/0 | 17,377/0 | 17,377/0 | 17,377/0 | 0/0 |

Native remainder agreed with the binary oracle on all pairs. The decimal candidate agreed with its oracle on all pairs. Constructed decimal values can lose their mathematical relationship during Number conversion (25 in this dataset); expectations are for the canonical decimal values after conversion. Binary-constructed multiples demonstrate that decimal is inappropriate when the application requires exact IEEE-754-value arithmetic. Samples are deliberately adversarial, not a workload distribution or proof over all finite pairs.

### Runtime cost

Standalone configured-predicate microbenchmark, 4096 values per group, fixed divisor, seven measured rounds after two warm-up rounds, median ns per call. Ryzen 5 3600/Linux/Node 24.20.0; one run:

| Dataset | Binary | Quotient | Legacy | Bounded | Decimal |
| --- | ---: | ---: | ---: | ---: | ---: |
| Safe integers, divisor 3 | 29 | 49 | 35 | 16 | 30 |
| Decimal hundredths, divisor 0.03 | 85 | 53 | 25 | 25 | 701 |
| Large exponents, divisor 1e-300 | 706 | 13 | 708 | 709 | 2,151 |

Node 22.22.1 decimal candidate: 61 / 687 / 2,047 ns respectively. Timing is indicative, not a gate: implementations have different semantics, the microbenchmark excludes Step/Definition construction and pipeline overhead, and no bundled Step has been measured. Avoid premature optimizations; the safe-integer path is justified because exact integer and canonical decimal semantics agree within that domain. Never use binary remainder as an unrestricted positive shortcut for decimal validation (the 128 case above disproves that optimization).

## Accepted contract (MO1)

- `multipleOf(divisor)`: synchronous success-channel refinement, preserves original input including same-kind literal/brand and signed zero. Same static numeric-kind restriction as NR2, exact configured divisor type.
- `bigint`: exact native remainder. `number`: exact canonical decimal semantics, defined by String(value) and String(divisor); no epsilon and no automatic rounding of arithmetic results.
- Reject zero (including -0, 0n) and nonfinite number divisors at factory construction with TypeError, matching legacy policy. Negative nonzero divisors allowed; sign does not change divisibility. Nonfinite number input fails normally.
- Declare own failure `notMultipleOf: { value: V, divisor: N }` contract-first; use Generic + Dependent and explicit Fluent override, matching the existing range Steps. No additional input coercion or output transformation.
- Definition operation multipleOf and params [divisor], no undocumented setting; derived decimal parts precomputed during configuration, not a second public definition parameter. Use native remainder for safe-integer pairs only; otherwise parse canonical decimal coefficient/exponent and compare with BigInt remainder after exponent alignment. Exponents are bounded by finite Number; no external decimal dependency.
- No binary/approximate modes or additional factories yet. Native binary predicates can be authored explicitly if needed. Approximate measurement/rounding semantics should be specified separately if needed, with explicit units and tolerance; not an implicit widening of a validation contract.

### JSON Schema and future compilation

For a JSON-compatible finite number input and divisor interpreted as their canonical decimal JSON representations, exact divisibility matches the mathematical keyword. A negative divisor may be translated to abs(divisor); bigint, NaN, infinities and arbitrary-precision source text outside the Number domain cannot be mapped losslessly by this keyword alone. A schema or instance JSON token that rounded when parsed (e.g. 9007199254740993) cannot be recovered. Do not advertise raw JSON arbitrary-precision conformance or universal round-trip equivalence. No external test-suite result (retrieval unavailable), JSON Schema adapter or JIT implementation is claimed. The configured divisor can be precompiled for a future JIT, but runtime and compiled paths must use identical semantics.

### Acceptance and implementation

MO1 was accepted after the research above. Exact canonical decimal is recommended for common validation and canonical JSON Schema interoperability despite slower fractional validation and loss of exact binary arithmetic semantics. Exact binary is a defensible alternative for an IEEE-754-oriented general-purpose primitive, but does not meet the usual decimal validation expectation. Do not adopt an inferred hybrid. Implementation plan: a single Step Unit, with precise direct/fluent/tuple and packed declaration tests, invalid configuration, finite/nonfinite values, signed zeros, negative divisors, huge bigint, known disagreements and seeded reference checks; run the full check and Node 22 exact-tarball verification before PR/merge.

## Implementation verification (2026-12-08)

The Step Unit implements the accepted contract with private canonical-decimal parsing, precomputed divisor coefficient/exponent, native safe-integer and bigint remainder paths, and no type assertions or Core/dependency changes. It uses the existing range authoring type helpers and explicit Fluent override.

- Node 24.20.0 full `pnpm check` passed: 87 tests in 37 files, 15 public type fixtures, 8 bundle scenarios, docs/build/lint and 23 executable documentation examples, exact tarball contract and selective tree-shaking checks. The new six tests include named regression cases, configuration errors, precise input and divisor types, issue provenance, and seeded independent decimal-oracle and bigint properties.
- Node 22.22.1 verified the same tarball with and without optional peer, including all 23 examples. Re-running the research corpus with its decimal predicate replaced by the built public `multipleOf(d).run(success(v)).ok` (excluding benchmark timings) also gave 0 mismatches on 119,488 pairs under Node 24.
- Coverage: statements 96.29%, branches 92.92%, functions 99.46%, lines 95.68%; all four metrics for multipleOf.ts are 100%.
- All 15 selected fixed type fixtures retain their historical exact instantiation counts. Six existing selective bundle scenarios remain unchanged; all-validation is 5,124 B gzip (+424 versus NR1–NR3, +1,045 versus R3); all-public is 6,845 B (+411 versus NR1–NR3, +1,025 versus R3).
