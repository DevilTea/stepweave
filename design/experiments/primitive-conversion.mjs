/* eslint-disable no-console -- Standalone research report. */
// Research only, not a public contract.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ts from 'typescript'

const cases = ['', ' ', '01', '+1', '-0', '0x10', '-0x10', '0b11', '-0b11', '1e3', '1e400', '1.0', '1_000', 'Infinity', 'NaN', 'true', 'false', '42', ' 42 ', '12px', '0XFF']
const dir = mkdtempSync(join(tmpdir(), 'stepweave-conversion-'))
try {
	const file = join(dir, 'probe.ts')
	writeFileSync(file, cases.map((value, i) => {
		const literal = JSON.stringify(value)
		return `type C${i} = [${literal} extends \`\${number}\` ? true : false, ${literal} extends \`\${bigint}\` ? true : false]`
	})
		.join('\n'))
	const program = ts.createProgram([file], { strict: true, noEmit: true, skipLibCheck: true, types: [] })
	const checker = program.getTypeChecker()
	const source = program.getSourceFile(file)
	assert(source)
	const results = cases.map((value, index) => {
		const declaration = source.statements[index]
		const [numberType, bigintType] = checker.getTypeArguments(checker.getTypeAtLocation(declaration.type))
			.map(type => checker.typeToString(type) === 'true')
		let bigint
		try {
			bigint = BigInt(value)
		}
		catch {
			bigint = 'throws'
		}
		return { value, numberType, bigintType, number: Number(value), bigint }
	})
	const byValue = new Map(results.map(row => [row.value, row]))
	assert.deepEqual([byValue.get(' ').numberType, byValue.get(' ').bigintType], [true, false])
	assert.deepEqual([byValue.get('-0x10').bigintType, byValue.get('-0x10').bigint], [true, 'throws'])
	assert.deepEqual([byValue.get('01').bigintType, byValue.get('01').bigint], [false, 1n])
	assert.deepEqual([byValue.get('1e400').numberType, byValue.get('1e400').number], [false, Infinity])
	console.table(results.map(row => ({ ...row, value: JSON.stringify(row.value) })))
}
finally {
	rmSync(dir, { recursive: true, force: true })
}

assert.equal(Number(null), 0)
assert.equal(Number('not a number'), NaN)
assert.equal(Boolean('false'), true)
assert.equal(Boolean([]), true)
assert.equal(String(Symbol('x')), 'Symbol(x)')
assert.equal(String(null), 'null')
assert.equal(Number(9007199254740993n), 9007199254740992)
assert.throws(() => BigInt(1.5), RangeError)
assert.throws(() => Number(Symbol('x')), TypeError)
const custom = {
	toString: () => 'method',
	[Symbol.toPrimitive]: () => 'primitive',
}
assert.equal(String(custom), 'primitive')
assert.equal(custom.toString(), 'method')

const bounds = [-(2n ** 53n) - 1n, -(2n ** 53n), -(2n ** 53n) + 1n, 0n, 2n ** 53n - 1n, 2n ** 53n, 2n ** 53n + 1n, 2n ** 2048n]
for (const value of bounds)
	assert.equal(Number.isSafeInteger(Number(value)), value >= BigInt(Number.MIN_SAFE_INTEGER) && value <= BigInt(Number.MAX_SAFE_INTEGER))
assert(Number.isNaN(new Date('bad')
	.getTime()))
assert.equal(new Date(8640000000000001)
	.getTime(), NaN)
assert.equal(new Date(1.9)
	.getTime(), 1)
// Host-dependent string parsing observation; not a portability assertion.
console.log('Date normalization on this host:', new Date('2024-02-30')
	.toISOString())
console.log('Native conversion and safe-range boundary checks passed')
