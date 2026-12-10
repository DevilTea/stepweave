# Native JSON serialization research (pending strict contract)

J1–J3 use native JSON.parse/JSON.stringify. This document does not accept a
strict option or a new factory. Legacy reference: Valchecker 38a7163,
packages/internal/src/steps/toStrictJSONString/toStrictJSONString.ts.

## Evidence

Run `node design/experiments/json-replacer.mjs`. Verified on Node 24.20.0 and 22.22.1; the unavailable-API branch was also run with both Raw JSON methods removed in an isolated process.
The research probe is not production code.

- Native Raw JSON is a primitive JSON text wrapper, not a parser for arbitrary
  JSON documents. It cannot replace the validator. Native stringify emits the
  wrapped text verbatim; a fake object with a rawJSON property is not branded.
  Feature detection can recognize native wrappers as opaque. When the detector
  is unavailable, ordinary serialization still delegates to the native engine;
  do not emulate Raw JSON with sentinel strings or postprocessing.
- A native replacer sees visited values after toJSON and before unboxing
  wrapper objects. It can reject undefined, functions, symbols and bigint at
  visited slots and use the callback holder to track the serialized path.
  Ordinary getter and toJSON hooks are read/called once in the probe.
- The callback cannot observe a getter/Proxy/toJSON exception that occurs
  before it is invoked. Two different failing getter keys can produce identical
  callback traces and the same error object. Therefore complete operation
  failure paths cannot be inferred from the replacer alone.
- Raw JSON can contain a number lexeme beyond JS number range, e.g. 1e400,
  and a large integer that JS parsing rounds. Do not claim native raw support
  implies a finite-number or round-trip precision guarantee.
- Symbol keys, non-enumerable keys and Map/Set entries are not visited;
  toJSON can replace a whole source object; non-finite numbers, negative zero
  and boxed primitives can coerce; inherited array slots may fill holes.
  A replacer-only check is not a universal no-data-loss guarantee.

## Candidate paths (not accepted)

A. Native slot guard: for visited post-toJSON values, reject selected unsupported
slots, track their path, and report native thrown exceptions at the Step root.
Retain native conversions and Raw JSON. This is small and avoids an intermediate
tree, but is deliberately narrower than legacy strict validation.

B. Plain JSON data contract: validate an explicitly defined JSON data model
(recursively, with its own policies for holes, accessors, symbols, prototypes,
cycles, numbers and Raw JSON). A native replacer cannot observe all invalid
input. This needs separate traversal; it is not simply stricter stringify.

C. Migrate legacy strict semantics, including exact operation failure paths:
retain custom traversal / preparation, audit differences from the native
serializer and explicitly handle branded Raw JSON. Greater complexity and
maintenance. Avoid unless the legacy guarantee itself is required.

Recommendation: keep J1–J3 as native operations; prefer A only if there is a
concrete need for rejecting visited lossy slots. Prefer explicit names and
guarantees over a vague "strict" or "lossless" label. B serves a different
data-model use case. No public strict implementation has been accepted.

References: https://tc39.es/ecma262/multipage/structured-data.html#sec-json-object
