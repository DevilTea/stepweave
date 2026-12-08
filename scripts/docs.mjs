import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'
import { emit, inventory } from './catalog.mjs'

const entries = inventory()
const check = process.argv.includes('--check')
const onlyExamples = process.argv.includes('--examples')
const pkg = 'packages/stepweave'
const config = ts.readConfigFile(`${pkg}/tsconfig.test.json`, ts.sys.readFile)
const opts = ts.parseJsonConfigFileContent(config.config, ts.sys, path.resolve(pkg))
const program = ts.createProgram(opts.fileNames, opts.options)
const checker = program.getTypeChecker()
const diagnostics = ts.getPreEmitDiagnostics(program)
assert.equal(diagnostics.length, 0, ts.formatDiagnosticsWithColorAndContext(diagnostics, { getCurrentDirectory: () => process.cwd(), getCanonicalFileName: f => f, getNewLine: () => '\n' }))
const metadata = []
const sidebar = {}
const paths = []
const snippets = new Map()
for (const entry of entries) {
	const { domain, group, name, example, doc } = entry
	const { definition } = await import(pathToFileURL(path.resolve(example)).href)
	assert.equal(definition.operation, name)
	assert.equal(definition.failureInventory, 'declared')
	assert.equal(definition.selectedCase, undefined)
	const publicEntry = program.getSourceFile(path.resolve(`${pkg}/dist/${domain}.d.mts`))
	const exported = checker.getExportsOfModule(checker.getSymbolAtLocation(publicEntry))
		.find(s => s.name === name)
	assert(exported, `missing built export ${name}`)
	const sym = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported
	const signatures = checker.getSignaturesOfType(checker.getTypeOfSymbolAtLocation(sym, sym.valueDeclaration ?? sym.declarations[0]), ts.SignatureKind.Call)
		.map(s => checker.signatureToString(s, undefined, ts.TypeFormatFlags.NoTruncation))
	const snippet = fs.readFileSync(example, 'utf8')
		.match(/\/\/ #region usage\n([\s\S]*?)\/\/ #endregion usage/)
	assert(snippet, `missing usage region ${example}`)
	const sourceText = fs.readFileSync(example, 'utf8')
	assert.equal((sourceText.match(/\/\/ #region usage/g) ?? []).length, 1, 'expected exactly one region')
	assert.equal((sourceText.match(/\/\/ #endregion usage/g) ?? []).length, 1, 'expected exactly one end marker')
	snippets.set(path.resolve(example.replace(/\.examples\.ts$/, '.doc-snippet.mts')), snippet[1])
	if (onlyExamples)
		continue
	const own = Object.entries(definition.failureDocs ?? {})
	const page = `docs/reference/${domain}/${group}/${name}.md`
	const markdown = `# ${name}\n\n${definition.description}\n\n${fs.readFileSync(doc, 'utf8')
		.trim()}\n\n**Execution mode:** ${definition.mode}\n\n## Usage\n\n\`\`\`ts\n${snippet[1]}\`\`\`\n\n## Factory signature\n\n\`\`\`ts\n${signatures.join('\n')}\n\`\`\`\n\n## Own failures\n\n${own.map(([code, value]) => `- \`${code}\`: ${value.description}`)
		.join('\n') || 'No declared own failures.'}\n\n${definition.children.length ? 'Child failures depend on the configured child Steps.\n' : ''}`
	emit(page, `${markdown.trimEnd()}\n`, check)
	paths.push(page)
	;((sidebar[domain] ??= {})[group] ??= []).push({ text: name, link: `/reference/${domain}/${group}/${name}` })
	metadata.push({ domain, group, name, mode: definition.mode, description: definition.description, ownFailures: definition.failureDocs, caseFailureDocs: definition.caseFailureDocs, signatures, representativeChildRoles: definition.children.map(c => String(c.role)) })
}
const host = ts.createCompilerHost(opts.options)
const originalRead = host.readFile.bind(host)
const originalExists = host.fileExists.bind(host)
host.readFile = file => snippets.get(path.resolve(file)) ?? originalRead(file)
host.fileExists = file => snippets.has(path.resolve(file)) || originalExists(file)
const snippetProgram = ts.createProgram([...snippets.keys()], { ...opts.options, noEmit: true }, host)
const snippetDiagnostics = ts.getPreEmitDiagnostics(snippetProgram)
assert.equal(snippetDiagnostics.length, 0, ts.formatDiagnosticsWithColorAndContext(snippetDiagnostics, { getCurrentDirectory: () => process.cwd(), getCanonicalFileName: f => f, getNewLine: () => '\n' }))
if (!onlyExamples) {
	const found = fs.existsSync('docs/reference')
		? fs.readdirSync('docs/reference', { recursive: true })
				.filter(f => f.endsWith('.md'))
				.map(f => path.join('docs/reference', f)
					.split(path.sep)
					.join('/'))
		: []
	for (const old of found) {
		if (!paths.includes(old)) {
			if (check)
				throw new Error(`orphan generated page ${old}`)
			fs.rmSync(old)
		}
	}
	emit('docs/.vitepress/sidebar.json', `${JSON.stringify(Object.entries(sidebar)
		.map(([domain, groups]) => ({ text: domain, items: Object.entries(groups)
			.map(([text, items]) => ({ text, items })) })), null, 2)}\n`, check)
	emit('docs/public/catalog.json', `${JSON.stringify(metadata, null, 2)}\n`, check)
}
console.log(entries.length, 'examples typechecked and executed;', onlyExamples ? 'examples only' : check ? 'documentation checked' : 'documentation generated')
