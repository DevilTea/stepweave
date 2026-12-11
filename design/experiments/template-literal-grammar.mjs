/* eslint-disable no-template-curly-in-string, no-console -- Literal TypeScript grammar and diagnostic output. */
import assert from 'node:assert/strict'
import ts from 'typescript'

const samples = ['', ' ', '\t', '\n', '0', '-0', '01', '+1', '-1', '1.0', '.5', '5.', '1e3', '1e999', '0x10', '-0x10', '0b10', '-0b10', '0o10', '0XFF', '0x', '1_000', '1n', 'NaN', 'Infinity', ' 1 ', '1\n', '\u00A0', '１２', 'abc1', 'ax1', 'axbx1', '1abc', '💡1', 'a', 'a1']
const number = s => s !== '' && Number.isFinite(Number(s))
const bigint = s => /^(?:-?(?:0|[1-9]\d*)|-?0x[\da-f]+|-?0b[01]+|-?0o[0-7]+)$/i.test(s)
const shapes = [
	['${number}', number],
	['${bigint}', bigint],
	['${string}x${number}', (s) => {
		const i = s.indexOf('x')
		return i >= 0 && number(s.slice(i + 1))
	}],
	['${string}${number}', s => s.length > 0 && number(s.slice(1))],
	['${number}${string}', s => s.length > 0 && number(s.slice(0, 1))],
	['${string}${string}', () => true],
]
const cases = shapes.flatMap(([shape, match]) => samples.map(value => ({ shape, value, runtime: match(value) })))
const source = cases.map(({ shape, value }, i) => `type T${i} = ${JSON.stringify(value)} extends \`${shape}\` ? true : false`)
	.join('\n')
const name = 'template-grammar-probe.ts'
const options = { noLib: true, strict: true }
const host = ts.createCompilerHost(options)
const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true)
host.getSourceFile = path => path === name ? file : undefined
const program = ts.createProgram([name], options, host)
const checker = program.getTypeChecker()
const mismatches = cases.flatMap((entry, i) => {
	const expected = checker.typeToString(checker.getTypeAtLocation(file.statements[i])) === 'true'
	return expected !== entry.runtime ? [{ ...entry, expected }] : []
})
assert.deepEqual(mismatches, [])
console.log(`TypeScript ${ts.version}: ${cases.length} grammar membership checks matched`)
