# First-release readiness research

Status: RC1–RC4 accepted 2026-12-11; baseline evidence below is historical. No npm publication, package-name reservation, release tag, Trusted Publishing configuration, or Pages deployment is authorized by this document.

## Baseline

- `main` at `927166437e94621926a77d7449a0e435f1a7e8c2`, [CI run 48749907090](https://github.com/DevilTea/stepweave/actions/runs/48749907090), both Node 24 full check and Node 22 exact packed runtime passed.
- Built-in migration: 106 factories, 114/115 legacy units covered or mapped. Strict JSON serialization is deliberately deferred; no legacy compatibility aliases or analysis/presets exports.
- Four ESM package entry points, one shared runtime, no runtime dependencies, optional Standard Schema peer, MIT license and README present in the tarball. The CI artifact was 52,380 bytes (SHA-256 `023368cd4850d6f5faf1e336f6be5808ff787fbd68d6700f0b0bb8bb231a02e4`). It was still version 0.0.0, not a release candidate.
- Browser smoke: 23/23 packed consumer modules in Chromium 152 and 153, Firefox 162 and Playwright WebKit 27.2. Firefox/WebKit used a local HTTP server and import maps; their extracted package files matched the CI tarball byte-for-byte. This is engine smoke evidence, not an exhaustive browser/device or historical version guarantee.
- Packed type testing: TypeScript 5.5.4, 5.6.3, 5.7.3, 5.8.3 and 5.9.3 passed the strict DOM consumer fixtures and isolated bare ES2022 declaration fixture; 5.4.5 failed three inference assertions (filter and refine predicate narrowing), although bare declarations passed.
- Expanded 5.5.4 and 6.0.3 probe: strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes, ES2022 + DOM, NodeNext and Bundler resolution all passed 22 consumer modules, 106 independently extracted Step snippets, 10 handwritten snippets and the core/Standard Schema compile fixtures. The isolated bare ES2022 declaration fixture also passed both compilers. For the compile-only private subpath rejection, an empty type import replaced the side-effect import because TypeScript 5.5 does not have noUncheckedSideEffectImports. Optional peer installed for the Standard Schema type fixture.
- Current manifest declares Node `^22.22.1 || ^24.11.0`. CI tests the current supported major lines. Separate Linux x64 runtime-only checks of the identical CI tarball passed on Node 22.22.1 and 24.11.0, including all 106 Step examples, handwritten examples, consumer fixtures and both optional-peer states. The first 22.22.1 attempt failed in the pnpm installer cache; a sequential retry with the normal pnpm environment passed. The library itself is built to ES2022.
- Engineering metrics are observations, not gates: inline-one gzip 2,833 B; string-only 5,100 B; three-step fluent 5,291 B; all-public 22,777 B. Reported changes versus 61e8622 are not isolated causal measurements; surface area and core implementation both changed. Existing selective tree-shaking checks pass.
- Handwritten documentation examples previously lacked a dedicated packed consumer check. The readiness branch adds this check after installation of the optional peer and refreshes stale R3 status statements.

## Remaining review and decisions

The four public entry points and accepted design decisions remain the candidate first-release surface. Keep general-purpose Core and validation separate. No additional unaccepted API is necessary merely to ship the first version. A focused public-type probe confirmed that Input, Output and ErrorOf inspect success-channel Step, DependentStep and Pipeline; for RawStep, RecoveryStep and unspecialized CaseStep these helpers currently resolve to never. Use a selected case/asUnion for CaseStep; do not silently define new semantics for error-input and retained-failure contracts. Document this boundary rather than expand the helpers incidentally in release preparation.

### Accepted first-release contract (RC1–RC4)

- **RC1 — Compatibility:** ESM only. Retain existing Node engine range if its lower-bound runtime checks pass. TypeScript 5.5 is the compiler floor; use the oldest supported compiler plus current development compiler in a durable compatibility gate. Treat modern browser evidence as tested engine versions, not an unverified minimum browser version. Explicitly document platform-dependent features and optional peer usage.
- **RC2 — Version/channel:** start at 0.1.0-rc.0 on npm `next`, then promote a separately verified 0.1.0 on `latest` after feedback. Keep 0.x compatibility expectations explicit. Publication itself needs separate authorization. The user prioritized documentation, JIT research and competitor comparison before release engineering.
- **RC3 — Artifact and distribution:** build once from the exact selected source revision, run the existing full check and compatibility gates, then use the identical tested tarball for a separately authorized publication. Keep GitHub Actions on a hosted runner, restrict write permissions to the relevant job, and separate build verification from publishing. Prefer npm stage-only OIDC trusted publishing for established packages, with maintainer 2FA approval; no reusable publishing token in repository CI. A new package requires an explicit bootstrap decision. Do not stage a nonexistent package as a supposedly private dry run: npm creates a public 0.0.0-stage placeholder. The initial package creation and trusted publisher configuration are independent authorized actions.
- **RC4 — Docs:** continue the existing VitePress build and generated reference. Prepare deployment only after choosing a documentation URL and publish trigger; GitHub Pages project deployment requires the correct base path and separate Pages deployment permissions. No deployment from ordinary CI.

## Source and operational boundaries

On 2026-12-11, the npm registry returned HTTP 404 for `stepweave`; this neither claims nor reserves the name. GitHub has no tags/releases and the Pages endpoint returned 404, so a deployed docs URL could not be verified. The package remains at 0.0.0. No npm authentication/account settings were changed.

Official operational references, checked 2026-12-11:

- [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) — workflow-specific OIDC; stage-only configuration and 2FA approval; GitHub-hosted runners; configuration must be validated by a first successful publish within two days.
- [npm staged publishing](https://docs.npmjs.com/staged-publishing/) — npm CLI 11.15.0 or later, Node 22.14.0 or later; staging an unpublished name creates a public placeholder. Interactive approval remains required for the staged version.
- [GitHub Pages custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows) — separate Pages deployment job, artifact and narrowly scoped OIDC/Pages permissions.
