# Native Set and Map integration candidate

Status: implementation candidate on feat/set-map-collections; public contract acceptance pending. Builds on CC1, CC3 and CC4 from [collection contracts research](collection-contract.md), with CE1–CE5 Record superseding CC2. No change to accepted Core or Record semantics.

## NC1: native output and configured children

Use `set(item, policy?)` and `map({ key, value }, policy?)` in direct and fluent APIs, with owned synchronous unknown-input validation children. Infer `Set<O>` and `Map<K, V>` exactly, including literal types; key K is unconstrained. Accept direct configured Pipelines without callbacks or asStep. Shape failures and duplicate failures are declared contract-first. The exact transformed type survives in the payload. Map uses firstKey/key, matching current Record, rather than legacy firstSourceKey/sourceKey.

The output is a fresh native collection, preserving original entry order on success. Both factories reject a transformed collision under SameValueZero, never silently drop or overwrite a value. A Map destination is reserved only after both key and value succeed. This does not require finite-domain witnesses, since Map<K,V> and Set<O> do not require the presence of every member of a finite type.

## NC2: snapshot semantics and failure coordinates

Use intrinsic Set values and Map entries to identify genuine native collections (cross-realm accepted; fake prototypes and proxies rejected). Ignore custom instance iterators. Shallow snapshot the entries before running children. Original coordinates and entry references are fixed even if a child mutates the source; the child can still mutate a referenced object. This deliberately differs from the legacy live traversal and has O(n) up-front allocation even when the first child fails. No runtime size evidence or performance target is proposed.

Set issues prepend the source index; Map issues prepend the source index followed by key or value. This preserves legacy Map addressing, not a synthetic JavaScript object property or arbitrary object-as-path-segment. Collision issues use the key role. An outer policy determines whether to stop or collect; in collect-all run both Map children even on key failure. No user exception is converted to an Issue.

## NC3: minimum shared implementation

Keep visitIndexed in the existing internal traversal layer. Extract claim (first successful destination ownership) and pair (ordered child evaluation) from Record into validation-private structures/shared.ts, reused by Set/Map/Record as appropriate. Native snapshot, output construction, canonicalized Record keys, and failure projection stay specialized. The Record refactor only relocates the existing helpers; no semantic changes.

Runtime tests discriminate data loss, collision owner selection, SameValueZero, cross-realm values, malformed receivers, mutation, and both policies. Shared tests exercise 200 seeded arbitrary collision sequences and all eight pair/policy combinations. Public consumer fixture verifies nested collection output, exact collision payload types, negative child constraints, and nested failure coordinates under strict consumer options. Full engineering verification is recorded by the candidate PR, not inferred from this design.
