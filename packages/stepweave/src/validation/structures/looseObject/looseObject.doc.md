Validates declared own keys and preserves undeclared own string and symbol values, including non-enumerable ones. Returns a fresh ordinary object, inferring known validated fields and unknown extra values. Inherited properties do not satisfy required fields and are not copied.

After all declared children succeed, snapshot undeclared keys and read each still-present extra once on the original receiver. Materialize writable, configurable data properties, preserving extra enumerability but not accessors or prototypes. Values are copied shallowly; extra getters are not invoked on declared validation failure, and thrown exceptions follow the normal execution contract. Input is not mutated by this Step.

Accepts owned synchronous unknown-input validation children and the existing optional positional fail-fast or collect-all policy. No callback form or implicit async promotion.
