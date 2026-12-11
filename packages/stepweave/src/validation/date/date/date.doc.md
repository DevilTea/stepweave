Checks a native Date internal slot and rejects Invalid Date. Preserves the original Date object; does not parse strings or numbers, clone, freeze, or promise future validity of a mutable Date.

Accepts genuine cross-realm Dates and subclasses. Objects that merely inherit Date.prototype, proxies wrapping Dates and structural lookalikes are rejected. Uses native getTime rather than an overridden instance method. Native branding alone does not guarantee a modified prototype still exposes every usual Date method.
