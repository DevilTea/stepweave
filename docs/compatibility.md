# Compatibility

## Package and toolchain

Stepweave is an ESM-only TypeScript library, built to ES2022. The supported compiler floor is TypeScript 5.5. The manifest supports Node.js 22.22.1+ in the 22.x line and 24.11.0+ in the 24.x line.

The four public import paths are:

- `stepweave` — Core, Result types and Pipeline authoring.
- `stepweave/steps` — domain-neutral transformation and composition factories.
- `stepweave/validation` — validation factories, issue helpers and validation authoring.
- `stepweave/standard-schema` — outgoing Standard Schema V1 adapter; install `@standard-schema/spec` when using its TypeScript declarations.

There are no runtime dependencies. Conditional tree shaking depends on the bundler and actual imports; registering a factory intentionally retains that factory.

## Browsers

The exact packed consumer fixtures passed Chromium 152/153, Firefox 162 and Playwright WebKit 27.2 in the first-release readiness baseline. These are tested engine versions, not a promised minimum browser version.

Platform-dependent validators (such as Blob, File, URL and Unicode RGI emoji) use platform capabilities. Their behavior can depend on the actual runtime and Unicode version. Some features report a configuration error if the corresponding platform capability is unavailable; consult each Step page.

## Release status

The library is not published to npm yet. The planned first release is 0.1.0-rc.0 on the next dist-tag. See the [GitHub repository](https://github.com/DevilTea/stepweave) for current source and accepted design decisions.
