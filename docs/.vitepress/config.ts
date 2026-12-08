import { defineConfig } from 'vitepress'
import sidebar from './sidebar.json' with { type: 'json' }

export default defineConfig({
	title: 'Stepweave',
	description: 'Typed, inspectable Result pipelines',
	themeConfig: {
		nav: [{ text: 'Guide', link: '/guide' }, { text: 'Reference', link: '/reference/validation/primitives/string' }],
		sidebar,
	},
})
