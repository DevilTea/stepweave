import { defineConfig } from 'vitest/config'

export default defineConfig({
	test: {
		include: ['packages/stepweave/src/**/*.unit.test.ts'],
		coverage: {
			enabled: false,
			provider: 'v8',
			include: ['packages/stepweave/src/**/*.ts'],
			exclude: ['**/*.test.ts', '**/*.examples.ts'],
			reporter: ['text', 'json', 'json-summary'],
			reportsDirectory: 'coverage',
		},
	},
})
