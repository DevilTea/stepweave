import { defineConfig } from 'tsdown'

export default defineConfig({
	entry: ['src/index.ts', 'src/steps.ts', 'src/validation.ts', 'src/standard-schema.ts', 'src/compile.ts', 'src/vite.ts'],
	format: 'esm',
	target: 'es2022',
	dts: { tsconfig: './tsconfig.lib.json' },
	clean: true,
	publint: true,
	deps: { neverBundle: ['@standard-schema/spec', 'vite'] },
})
