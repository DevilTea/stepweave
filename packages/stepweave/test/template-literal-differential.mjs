import assert from 'node:assert/strict'
import process from 'node:process'
import { createBuilder } from 'stepweave'
import { templateLiteral, templatePart } from 'stepweave/validation'
import ts from 'typescript'

const { string, number, bigint, boolean } = templatePart
const isSlot = value => value !== null && typeof value === 'object'
const v = createBuilder({ templateLiteral })
function typeOf(value) {
	if (isSlot(value))
		return value.kind
	if (typeof value === 'bigint')
		return `${value}n`
	return value === undefined ? 'undefined' : JSON.stringify(value)
}
function typePart(part) {
	return Array.isArray(part)
		? part.map(typeOf)
				.join(' | ')
		: typeOf(part)
}

const alphabet = [string, number, bigint, boolean, '', 'x', '1', [string, 1], [number, '12'], ['a', '1'], [number, 12], [bigint, -1n]]
const inputs = ['\u0000', '\u00001\u0000', '', 'x', '1', '12', '123', '-1', '-12', '0', '01', '1x', 'x1', 'xx1', 'a1', '12x', '1xx', '111', '112', 'true', 'false', 'true1', '1false', '1true', '1true2', '  ', '\n', '💡1', '0x10', '1e3', '-0x10', '+1', '1.0']
const grammars = [[]]
for (const a of alphabet) {
	grammars.push([a])
	for (const b of alphabet) {
		grammars.push([a, b])
		for (const c of alphabet)
			grammars.push([a, b, c])
	}
}
grammars.push(['\u0000', number, '\u0000'], [number, string, string, string], [string, string, string, number], [string, [number, '12'], string, string], [number, ['a', ''], string, string])

const cases = grammars.flatMap((parts, i) => {
	const schema = v.templateLiteral(parts)
	return inputs.map(value => ({ i, value, actual: schema.execute(value).ok }))
})
const source = [
	...grammars.map((parts, i) => `type G${i} = \`${parts.map(part => `\${${typePart(part)}}`)
		.join('')}\``),
	...cases.map(({ i, value }, j) => `type T${j} = ${JSON.stringify(value)} extends G${i} ? true : false`),
].join('\n')
const fileName = 'template-literal-differential.ts'
const options = { noLib: true, strict: true }
const host = ts.createCompilerHost(options)
const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true)
host.getSourceFile = path => path === fileName ? file : undefined
const program = ts.createProgram([fileName], options, host)
assert.deepEqual(program.getSyntacticDiagnostics(file), [])
assert.deepEqual(program.getSemanticDiagnostics(file), [])
const checker = program.getTypeChecker()
const mismatches = cases.flatMap((entry, j) => {
	const expected = checker.typeToString(checker.getTypeAtLocation(file.statements[grammars.length + j])) === 'true'
	return entry.actual !== expected ? [{ ...entry, grammar: grammars[entry.i].map(typePart), expected }] : []
})
assert.deepEqual(mismatches.slice(0, 15), [])
process.stdout.write(`TypeScript ${ts.version}: ${grammars.length} grammars, ${cases.length} built-package runtime membership checks matched.\n`)
