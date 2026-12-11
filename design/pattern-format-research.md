# Pattern format refinements (PF1–PF3 accepted 2026-12-11)

Reference: Valchecker 38a7163, formats/pattern: isBase64, isBase64Url, isHex,
isCuid2, isNanoid, isUlid, isUuid, isMac and isHostname. These are syntax
checks, not parsers, brands, identity generators, cryptographic verification,
DNS or network access. Use independent synchronous dependent validation
factories preserving the exact receiver subtype, with statically declared
notBase64, notBase64Url, notHex, notCuid2, notNanoid, notUlid, notUuid,
notMac and notHostname, each carrying the original typed string in value.
No normalization, implicit decoding, external runtime dependencies or new
Core API. Keep identifiers and pattern policy separate from length and
custom-alphabet constraints, which can be composed with length/matches.

## PF1 — Canonical Base64 encodings

Use base64() and base64Url(). Standard alphabet requires padding exactly
when needed; URL-safe alphabet is unpadded only (a documented profile, not
a claim that all base64url specifications prohibit padding). Both accept
empty string, require complete octet representation, reject whitespace,
foreign alphabets and nonzero unused terminal bits. RFC 4648 sections
3.2–3.5 and 5 distinguish encoder canonicality from decoder permissiveness;
strict rejection is a deliberate validator choice. Valchecker describes
canonical padding but accepts nonzero pad bits, e.g. Zh== or Zh in the
URL-safe variant. Both decode to the same byte as Zg== or Zg. Rejecting
these alternate spellings avoids passing off decodable text as canonical.

Share a private pure predicate parameterized by alphabet and padding
policy; check length, alphabet and final sextet low bits without allocating
a decoded buffer or relying on permissive platform decoders. Future JWT
research may reuse the unpadded predicate, without claiming signature or
JSON validation. Do not add a permissive flag initially; compose custom
matches for a different profile.

Source: [RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html).

## PF2 — Hex and identifier profiles

- hex(): nonempty ASCII hex digits, case insensitive, no 0x prefix, no
  even-length requirement; a digit-string refinement, not Base16 byte
  decoding.
- nanoid(): nonempty default URL-friendly alphabet, arbitrary length;
  compose length(21) for default-size IDs. No claim about randomness or
  custom alphabet compatibility. Source: [Nano ID](https://github.com/ai/nanoid).
- cuid2(): retain the legacy lowercase letter followed by lowercase
  alphanumeric text, total length 2..32. Explicit bounded format profile,
  not a universal predicate for all generator settings. Source:
  [Cuid2](https://github.com/paralleldrive/cuid2) documents configurable
  length; the legacy bounds themselves are a project policy.
- ulid(): 26 Crockford Base32 digits, case insensitive, first digit 0..7
  to reject 130-bit overflow. No timestamp-age requirements. Source:
  [ULID specification](https://github.com/ulid/spec).

## PF3 — UUID, MAC and hostname profiles

- uuid(): exact hyphenated textual shape, case insensitive. Preserve
  legacy accepted version nibbles 1..8 and variant 8/9/a/b, plus nil and
  max special values. RFC 9562 reserves version 2 for DCE Security;
  acceptance is a syntactic policy, not proof of generation semantics or
  universality across historical variants. No version parameter initially.
  Source: [RFC 9562](https://www.rfc-editor.org/rfc/rfc9562.html).
- mac(): six hexadecimal octets with consistent colon OR hyphen separators,
  case insensitive; reject mixed separators (legacy accepts them). Text
  profile for 48-bit MAC addresses, not OUI registration, broadcast,
  unicast or local-address policy. No EUI-64 or compact/dotted spelling.
- hostname(): ASCII host-label profile (RFC 1035/1123), labels 1..63
  characters, alphanumeric endpoints, interior hyphens allowed, final
  label not all numeric, core name at most 253 characters. Accept one
  optional final root dot (legacy rejects it); reject bare root, underscores,
  IP literals, Unicode and empty internal labels. Accept syntactically
  valid ASCII A-label text without IDNA validity or DNS checks. Source:
  [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035.html) and
  [RFC 1123](https://www.rfc-editor.org/rfc/rfc1123.html).

## Evidence and limitations

The standalone probe (experiments/pattern-format-differential.mjs.txt)
compares candidate canonical Base64 checks with Node Buffer decoded then
re-encoded equality for both alphabets. It exhausts all 2- and 3-symbol
terminal groups, tests known malformed strings, and checks generated
encodings plus mutations. 572,516 comparisons agree on Node 24.20.0.
The remaining seven candidates passed 48 focused boundary vectors.
These are research predicates, not production Steps or exhaustive
standards-conformance tests. The Buffer reference is a test-only oracle;
no Node runtime dependency is proposed. For production contracts, packed inference, property tests, docs and
tree-shaking checks, see the Step units and migration record. Defer parsed formats, MIME and strict JSON until
separate design review.
