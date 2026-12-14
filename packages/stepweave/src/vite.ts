import type { Plugin } from 'vite'
import { generateExecutorFactory } from './internal/compile'
import { isOwnedPipeline } from './internal/core'

// Spike: a Vite plugin that compiles the exported schemas of matching
// modules at build time. The module is evaluated once in Node through
// Vite's module runner; every exported sync Pipeline inside the compiled set
// gets a generated executor, and its original expression is kept behind a
// thunk that builds the interpreter Pipeline only when something other than
// execute is used (definition, asStep, use) or when the realm has a then on
// Object.prototype.
export interface StepweaveCompileOptions {
	/** Modules whose exported schemas are compiled. Defaults to *.schema.{js,ts,mjs,mts}. */
	include?: RegExp
}

// A class with a private loader: a frozen instance of it was several times
// cheaper to create than a frozen object literal with a getter.
const helper = `class __StepweaveCompiled {
	#load
	constructor(build, factory) {
		let original
		this.#load = () => original ??= build()
		this.mode = 'sync'
		this.execute = factory(input => this.#load().execute(input))
		Object.freeze(this)
	}
	get definition() { return this.#load().definition }
	asStep() { return this.#load().asStep() }
	use(...args) { return this.#load().use(...args) }
}
`

interface Node { type: string, start: number, end: number, [key: string]: any }

export function stepweaveCompile(options: StepweaveCompileOptions = {}): Plugin {
	const include = options.include ?? /\.schema\.[cm]?[jt]s$/
	let root: string | undefined
	return {
		name: 'stepweave:compile',
		configResolved(config) {
			root = config.root
		},
		async transform(code, id) {
			if (!include.test(id.split('?')[0]!))
				return undefined
			// Evaluate the module as authored. stepweave stays external, so the
			// schemas come from the same package instance as the generator.
			const { runnerImport } = await import('vite')
			const { module } = await runnerImport<Record<string, unknown>>(id.split('?')[0]!, {
				root,
				configFile: false,
				logLevel: 'error',
				ssr: { external: ['stepweave'] },
			})
			const factories = new Map<string, string>()
			for (const [name, value] of Object.entries(module)) {
				if (typeof value !== 'object' || value === null || !isOwnedPipeline(value))
					continue
				const source = generateExecutorFactory(value as Parameters<typeof generateExecutorFactory>[0])
				if (source)
					factories.set(name, source)
			}
			if (factories.size === 0)
				return undefined
			const program = this.parse(code) as unknown as Node
			const edits: { start: number, end: number, text: string }[] = []
			for (const statement of program.body as Node[]) {
				if (statement.type !== 'ExportNamedDeclaration' || statement.declaration?.type !== 'VariableDeclaration')
					continue
				for (const declarator of statement.declaration.declarations as Node[]) {
					const name = declarator.id?.type === 'Identifier' ? declarator.id.name as string : undefined
					const factory = name && factories.get(name)
					if (!factory || !declarator.init)
						continue
					const init = declarator.init as Node
					edits.push({ start: init.start, end: init.end, text: `new __StepweaveCompiled(() => (${code.slice(init.start, init.end)}), ${factory})` })
				}
			}
			if (edits.length === 0)
				return undefined
			let out = code
			for (const edit of edits.sort((a, b) => b.start - a.start))
				out = out.slice(0, edit.start) + edit.text + out.slice(edit.end)
			return { code: `${helper}${out}`, map: null }
		},
	}
}
