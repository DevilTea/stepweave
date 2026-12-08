import { defineConfig } from 'vitest/config'

export default defineConfig({
	test: { include: ['packages/stepweave/src/**/*.unit.test.ts'], coverage: { enabled: false } },
})
