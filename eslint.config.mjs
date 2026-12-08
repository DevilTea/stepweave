import deviltea from '@deviltea/eslint-config'

export default deviltea({
	ignores: ['**/dist/**', 'coverage/**', 'reports/**', 'docs/.vitepress/cache/**', 'docs/reference/**', 'docs/.vitepress/sidebar.json', 'docs/public/catalog.json', 'packages/stepweave/src/steps.ts', 'packages/stepweave/src/validation.ts'],
})
