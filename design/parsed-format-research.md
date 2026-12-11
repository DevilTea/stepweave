# Parsed format refinements (PAF1–PAF3; accepted 2026-12-11)

Reference: Valchecker 38a7163, isIsoDate, isIsoTime, isIsoDateTime,
isIp, isEmail and isUrl. These six independent sync dependent validation
factories preserve the original string, its exact input subtype and failure
payload. They are not transforms, brands or parsers returning a new object.
No Core changes, new runtime dependencies, Node-only APIs or network calls
are proposed. Emoji and JWT have distinct Unicode/runtime and token/security
policies and remain for separate review, as do MIME and strict JSON.

## PAF1 — Calendar and clock syntax

- isoDate(): exactly YYYY-MM-DD with four-digit years 0000–9999, proleptic
  Gregorian month lengths and leap years. Use lexical shape plus numeric
  calendar checks, not Date.parse or timezone-sensitive conversion.
- isoTime(): HH:MM:SS with optional decimal fraction of arbitrary positive
  length using dot or comma. Ordinary hour 00–23, minute and second 00–59.
  Accept the bounded end-of-day representation 24:00:00 with an optional
  all-zero fraction, preserving legacy behavior. No timezone in this factory.
- isoDateTime(): date joined to time by uppercase T; optional uppercase Z
  or signed HH:MM offset (00–23 hour, 00–59 minute, independent of clock
  end-of-day rules). Accept local date-time without an offset; no conversion
  to an instant. Share the date, clock and offset checks with other two units.

These are the legacy bounded ISO 8601 extended calendar/clock profiles, not
all ISO 8601 or RFC 3339 representations. Exclude leap seconds, abbreviated,
basic, expanded-year, ordinal and week dates, lowercase separators and
whitespace. The ISO publication catalog confirms the 2019 standard and 2022
amendment; full normative text was not retrieved, and the candidate is
explicitly a project profile rather than a full conformance claim.

Source: [ISO 8601-1:2019/Amd 1:2022](https://www.iso.org/standard/81801.html).

Own failures: notIsoDate, notIsoTime, notIsoDateTime, each with value.

## PAF2 — IP address and email syntax

- ip(version?: 4 | 6): validate address text, default either version.
  IPv4 has exactly four decimal octets 0–255 without leading zeros except
  zero itself. IPv6 accepts eight 16-bit hexadecimal groups, a single
  compression marker replacing at least one group, and an embedded IPv4
  suffix occupying two groups. Reject zones, brackets, CIDR, ports,
  hexadecimal/octal IPv4 and surrounding whitespace. Not canonical RFC 5952
  formatting, not reachability or address-class policy. Reject invalid
  configuration. Own failure notIp with value and version (undefined for
  unrestricted); use ArgumentsDependent plus Dependent for exact optional
  argument inference. Source: [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986.html)
  IPv4address and [RFC 4291](https://www.rfc-editor.org/rfc/rfc4291.html) section 2.2.
- email(): practical ASCII dot-atom mailbox profile; one at-sign separator,
  nonempty atoms separated by single dots, ASCII local part 1–64 characters,
  total length at most 254 characters. Domain uses the accepted ASCII
  hostname label rules without a final root dot. Preserve legacy single-label
  hostname acceptance; no domain literals, display names, quoted local parts,
  SMTPUTF8, IDNA conversion or deliverability guarantee. This deliberately
  rejects legacy leading/trailing/consecutive local-part dots and all-numeric
  final domain label. Share private hostname predicate, not the public Step.
  Own failure notEmail with value. Source:
  [RFC 5321](https://www.rfc-editor.org/rfc/rfc5321.html) sections 4.1.2 and
  4.5.3.1; the ASCII length choice follows the SMTP path bound, but quoted
  local parts and address literals are outside this project profile.

## PAF3 — Parseable absolute URL and scheme allow-list

- url(...protocols): default http and https when no arguments. Override with
  positional scheme names without a colon, e.g. url('https') or
  url('http', 'https', 'ftp'). Validate scheme grammar at configuration,
  normalize ASCII case and snapshot immutable normalized Definition params.
  Reject malformed configuration rather than treating it as an input failure.
  Retain declared notUrl with value and readonly normalized protocols list;
  do not require statically fixed literal lists.
- Parse once with the platform WHATWG URL parser using no base; feature-detect
  URL.parse and fall back to new URL(value) with invalid input handled as a
  failure. If platform URL is unavailable, configuration is unsupported
  (throw TypeError rather than claiming every input is malformed). No
  required DOM ambient consumer type, new dependency or custom parser.
- Match the parsed scheme, not string prefix; preserve original text unchanged.
  WHATWG parser success is not equivalent to strict URL syntax. Deliberately
  retain native acceptance of recoverable forms such as https:example.com,
  surrounding ASCII space, tabs/newlines removed by the parser, host
  normalization, Unicode host and credentials. No URL safety/SSRF policy,
  DNS resolution, fetch or normalization output. Relative references fail
  because no base is supplied. Source: [WHATWG URL Standard](https://url.spec.whatwg.org/),
  sections 4.4 and 6.1.

## Evidence and limitations

The standalone probe (experiments/parsed-format-differential.mjs.txt) passed:

- 4,620,000 date candidates covering all four-digit years and months 0–13,
  days 0–32, compared with UTC calendar component round-trip via Date.
- 290,238 clock candidates including boundaries and fractional variations,
  plus ten focused date-time combinations.
- 270,021 address candidates against Node net.isIP, deliberately excluding
  zones accepted by the Node oracle; includes full/compressed IPv6, embedded
  IPv4, malformed separator/group cases and leading zeros.
- 15 email boundary vectors covering dot atoms, 254/64 lengths and
  hostname/ASCII policy.
- 10,057 URL.parse versus URL constructor comparisons on Node 24.20.0,
  with default/overridden scheme lists, recoverable inputs and seeded strings.

The separate type-only probe (experiments/parsed-format-types.ts.txt)
compiled under TypeScript 6.0.3 strict, exactOptionalPropertyTypes and
noUncheckedIndexedAccess. It verifies direct/fluent IP version inference
(omitted, literal and dynamic tuple), URL dependent input/failure types
through an existing normalized registered adapter, and negative contracts.
No runtime semantics are claimed from the type-only dummy factories. The production differential runner is now test/parsed-format-differential.mjs (executed by pnpm test:parsed-format after build); it compares actual configured Steps with the same oracles and tests native and fallback URL paths against the constructor.
The runtime probes verify candidate predicates, not production Steps or
browser platform conformance. Configuration validation, fallback detection
and missing platform behavior require production source/packed verification. No security or deliverability guarantee.
