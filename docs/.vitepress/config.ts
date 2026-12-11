import process from 'node:process'
import { defineConfig } from 'vitepress'
import sidebar from './sidebar.json' with { type: 'json' }

const base = process.env.STEPWEAVE_DOCS_BASE ?? '/'

export default defineConfig({
	base,
	title: 'Stepweave',
	description: 'Typed, inspectable Result pipelines',
	themeConfig: {
		nav: [
			{ text: 'Guide', link: '/guide' },
			{ text: 'Reference', link: '/reference/validation/primitives/string' },
			{ text: 'Compatibility', link: '/compatibility' },
		],
		sidebar: [
			{
				text: 'Guide',
				items: [
					{ text: 'Getting started', link: '/guide' },
					{ text: 'Core concepts', link: '/concepts' },
					{ text: 'Compatibility', link: '/compatibility' },
				],
			},
			...sidebar.map(group => ({ ...group, collapsed: true, items: group.items.map(item => ({ ...item, collapsed: true })) })),
		],
		search: { provider: 'local' },
		socialLinks: [{ icon: 'github', link: 'https://github.com/DevilTea/stepweave' }],
		editLink: { pattern: 'https://github.com/DevilTea/stepweave/edit/main/docs/:path' },
		footer: { message: 'Released under the MIT License.' },
	},
})
