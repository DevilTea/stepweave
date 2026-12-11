Validates declared own keys and rejects undeclared own string and symbol keys, including non-enumerable ones. Inherited properties do not count as extras and cannot satisfy required fields. Returns a fresh ordinary object with the same declared-field output type as object; exact own-key rejection is a runtime guarantee, not a TypeScript exact object type.

Unknown keys produce one unexpectedKeys issue at the object path, with frozen lists of observed and expected canonical keys. Fail-fast checks extras before reading declared values. Collect-all reports extras first, then visits declared fields in configured order.

Accepts owned synchronous unknown-input validation children and the existing optional positional fail-fast or collect-all policy. No callback form or implicit async promotion.
