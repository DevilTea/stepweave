# Stepweave repository guide

## Product and contract boundaries

- Stepweave is a general-purpose typed Result pipeline library. Validation is a domain adapter; do not couple core to validation-specific error shapes.
- The accepted architectural decisions and current migration status are in `design/decisions.md` and `design/migration.md`. The historical source is DevilTea Labs Discussion #106. Distinguish accepted decisions, implementation evidence, and deferred proposals.
- One publishable package under `packages/stepweave`; preserve public subpaths and a single runtime instance. Docs is private. Do not publish, push release tags, configure Trusted Publishing, or remove legacy repositories without separate authorization.
- Use contract-first named factories and declared failure codes, explicit sync/async modes, guided authoring. Definition metadata is inspectable; actual execution is framework-owned. Do not introduce a new public API merely for documentation.

## Commands

Use Node 24 LTS, pnpm 10.34.4, TypeScript 6 and the root catalog. Keep the pnpm lockfile and dependency supply-chain policy authoritative. Do not weaken trust or release-age checks to bypass dependency errors.

- `pnpm install --frozen-lockfile`
- `pnpm check` — catalog, build, typecheck, coverage/runtime tests, public type scalability, bundle size report, lint, documentation check/build, exact tarball consumer checks.
- `pnpm test:unit`, `pnpm test:types`, `pnpm test:examples`, `pnpm test:contracts` — focused checks (build first for public examples/types and consumer contracts).
- `pnpm test:coverage` — V8 coverage over implementation files, no numerical threshold yet.
- `pnpm test:scalability`, `pnpm test:bundle` — isolated public built-package checks and reports (build first).
- `pnpm bench:runtime` — standalone runtime benchmark (build first, run on an otherwise idle machine).
- `pnpm catalog:generate` and `pnpm docs:generate` — regenerate after source changes; `catalog:check` and `docs:check` must never silently regenerate.
- `pnpm docs:dev` — build/gen first.

## Step units

Use `pnpm new:step <steps|validation> <group> <camelCaseName>`. Each built-in Step unit contains name.ts, name.unit.test.ts, name.examples.ts, name.doc.md; optional name.types.test.ts and name.bench.ts when useful. Keep shared abstractions separate and test common behavior at the common layer. Do not recreate Core helpers in individual steps.

- Author test cases that discriminate plausible wrong behavior, include precise Failure payloads and edge cases, and verify type inference/negative contracts for dependent/generic/overloaded methods. Coverage is not itself proof of correctness. Use seeded fast-check properties for shared invariants where a generated input space adds value; keep example-based tests for specific regressions and edge cases.
- Examples use public package imports, explicit literal Result assertions and export a representative configured `definition`. A single `// #region usage` through `// #endregion usage` encloses the standalone, copyable snippet. Test-only assert import goes before the region, expected results after it. Both the complete example and extracted snippet are validated, including exact installed tarball.
- Document semantics/edge cases in Markdown, derive description, mode, own failure codes and signatures from actual configured Definitions/public declarations. Own failures are not exhaustive when the Step has children. Never infer universal child roles/params from a representative example.
- Generated barrels, docs/reference, docs/.vitepress/sidebar.json and docs/public/catalog.json are generator-owned; don't hand-edit. Every built-in has a document and tests. Keep release and migration decisions out of generated files.

## Change verification

Keep changes scoped; inspect adjacent contracts and tests first. Run narrowing tests, then `pnpm check` for meaningful changes. Do not claim coverage gates, platform compatibility or release readiness without evidence. CI runs the full check on Node 24 and validates the exact same packed artifact on Node 22 on Linux. CI uploads coverage and engineering reports even if a later check fails. Type scalability correctness is a gate; compiler timing, coverage percentages, bundle deltas and runtime benchmark timing are observations, not numeric gates. See `design/engineering-baseline.md` for the methodology. Existing migration source and history remain intact.
