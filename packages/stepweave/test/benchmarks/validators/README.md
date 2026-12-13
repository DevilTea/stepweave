# Validator comparison suite

Run from the Stepweave checkout with Node 24, the repository's pinned pnpm,
Git and tar. The first run needs access to the npm registry and public
Valchecker repository. Later installs can reuse pnpm's store.

```sh
pnpm bench:validators --verify-only
pnpm bench:validators
```

The default run builds and packs Stepweave from the current checkout.
An isolated consumer installs frozen Zod and Valibot dependencies and reads
the public exports from that exact Stepweave archive. Valchecker is built
from the pinned Git commit with its own frozen workspace dependencies.

```sh
# Repeat a subset with a CI artifact and a local Valchecker clone.
pnpm bench:validators \
  --stepweave-tarball /path/to/stepweave-0.0.0.tgz \
  --valchecker-dir /path/to/valchecker \
  --scenario nested-array --scenario nested-array-failure \
  --output reports/validator-candidate.json
```

Use a Stepweave archive made by `pnpm pack`. The local Valchecker
checkout only supplies Git objects, so its current branch, working files
and dist artifacts do not affect the build. Use `--help` for the
fixture list. The default outputs are `reports/validator-comparison.json`
and `reports/validator-verify.json`. Use distinct output paths to keep
baseline and candidate runs. Both reports include package versions,
host/runtime metadata, the Stepweave tarball SHA-256 and lock fingerprints.
Timing reports also contain every cell's samples and the mean of batch
medians in ns/op. Schema construction and execution are separate fixtures.

## Comparison contract

- Six adapters exercise Stepweave, Zod Classic, Zod Mini, explicitly compiled
  Zod, Valibot and Valchecker. Classic and Mini use their default
  parser behavior. A fixture describes one semantic schema and a shared
  set of inputs.
- Each isolated process validates 64 inputs before timing. Successful
  outputs must match exactly, including trimmed text and stripped unknown
  keys. Failures must match the expected ordered issue paths, which also
  verifies the issue count. The fixture inputs must remain unchanged.
- Runtime cells reuse a configured schema/parser, warm for 150 ms and take
  five 100 ms samples. Construction cells include the runner wrapper and
  explicit compilation where selected. Every timing cell retains the
  last 256 native Results or constructed runners. Two batches rotate
  execution order. Run on an idle host and use the same Node version and
  host when comparing reports.
- Libraries keep their native success and failure objects. Messages, error
  metadata, allocation cost and features outside the tested schemas can
  differ. Results describe these workloads on the measured host.
- The competitor versions are pinned in the consumer manifest and lockfile.
  To change pins, update both together in an isolated consumer with the
  repo's pnpm policy. Valchecker uses the commit in `fixtures.mjs`.

The `rtb-*` fixtures reuse the object case of
[typescript-runtime-type-benchmarks](https://github.com/moltar/typescript-runtime-type-benchmarks)
(MIT, commit `f398533`): its data and its loose and strict schemas.
That project times only the valid object. Here the loose schema is also
timed with unknown keys, which must be removed from the output, and with
one invalid field. A strict schema with an unknown key is not timed,
because the libraries report that issue at different paths.

To add a case, define its schema, fixed input factory and expected output
or ordered issue paths in `fixtures.mjs`. To add an adapter, implement the
schema constructors and native Result accessors in `adapters.mjs` and
register the adapter name in `fixtures.mjs`. Run verification for all
adapters before interpreting new timing cells.
