# Unknown object key policies (OP1–OP3 accepted 2026-12-11)

Reference: Valchecker 38a7163 strictObject and looseObject; current Stepweave
object uses Reflect.ownKeys for the configured shape, requires declared own
properties, and returns a fresh ordinary object with only validated keys.
Record intentionally traverses enumerable own keys, but object explicitly
addresses declared own properties (including hidden and symbol keys).

## Candidate

```ts
const fields = { name: v.string() }
v.object(fields)
v.strictObject(fields)
v.looseObject(fields)
```

With input { name: 'Ada', extra: 1 }, object strips extra, strictObject fails,
and looseObject preserves it. Keep the existing optional positional Policy
(fail-fast or collect-all) for all three.

- OP1: separate registered sync factories rather than changing object or
  introducing a mode overload. Share internal shape normalization and declared
  own-property traversal with object; retain independent contracts and
  tree-shaking. All use the existing non-array object boundary and unknown-input
  owned validation children. No implicit async, optional-property syntax, new
  Core API, or new object-brand boundary.
- OP2: strictObject explicitly rejects undeclared own keys from
  Reflect.ownKeys (strings and symbols, including non-enumerable ones).
  Inherited properties are not considered extras and cannot satisfy required
  declared fields. Report one unexpectedKeys issue at the object path with
  frozen keys and expectedKeys snapshots of canonical string/symbol keys.
  Since Round 48 the own keys are listed with getOwnPropertyNames and then
  getOwnPropertySymbols: the same keys in the same order for ordinary
  objects, but a Proxy input runs its ownKeys trap twice (owner decision,
  2026-12-13).
  For fail-fast, check this before reading any declared child values; for
  collect-all, emit it first and continue declared traversal in configured
  order. notObject, missingKey and child failure paths remain identical to
  object. Output has the same mapped shape type as object; TS structural
  object types cannot encode the runtime exact-own-key guarantee.
- OP3: looseObject returns a fresh ordinary object, preserves undeclared
  own keys (including symbols and non-enumerables), and transforms only
  declared fields. After successful declared validation, snapshot the extra
  key list and observe each still-present extra value once on the original
  receiver. Materialize ordinary data properties, preserve enumerability,
  make extras writable/configurable like declared fields, and use
  Object.defineProperty for every key (including "__proto__").
  Do not copy accessors, prototypes, property identity or private slots,
  invoke extra getters when declared validation fails, or promise deep copies.
  Throwing getters follow the existing execution exception contract.
  Infer mapped declared output intersected with Record<PropertyKey, unknown>,
  not Omit<CurrentInput, keyof Shape>: TS object types do not establish
  which properties are own or will survive copying.

## Evidence and alternatives

Legacy strictObject checks enumerable extras only, even though its looseObject
preserves all extra own descriptors. Aligning both with current own-property
object semantics is more predictable than importing this mismatch.
An options flag would reduce exported names but would add conditional output
and failure declarations (especially for dynamic options). Separate names
align with the three existing distinct runtime policies and avoid overload
complexity; the internal traversal can still be shared.

Run `node design/experiments/object-policy.mjs`. An actual descriptor-copy
probe shows that an extra getter sees the transformed name on the newly
constructed output, not its original value; an accessor using private slots
throws on the new receiver. A data-property snapshot instead observes the
original receiver exactly once, preserves non-enumerable and symbol keys,
and safely materializes an own "__proto__" without changing the output
prototype. This changes legacy looseObject accessor behavior intentionally.

Copy `design/experiments/object-policy-type.ts.txt` to
`packages/stepweave/test/consumers/.object-policy-probe.mts` and run the
same strict bundler-resolution source typecheck as the prior prototype.
The inference-only factory experiment compiled, including exact mapped known
fields, unknown extras, distinct own failure inventories, and a class-input
case demonstrating why retaining typed inherited methods is unsound.
The experiment does not execute children or implement production variants.

OP1–OP3 accepted and implemented in the three independent factories. See
decisions.md for the canonical contract, the object-policy packed consumer
and the unit tests for the production verification.
