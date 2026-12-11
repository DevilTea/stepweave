/* eslint-disable no-template-curly-in-string -- Template grammar failure text. */
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { templatePart as p } from '../template-parts'
import { templateLiteral } from './templateLiteral'

const v = createBuilder({ templateLiteral })
it('matches primitive literal composition and finite alternatives without coercing input', () => {
	const schema = v.templateLiteral([['a', 'b'], '-', [1, 2], null, undefined, true, 3n])
	for (const input of ['a-1nullundefinedtrue3', 'b-2nullundefinedtrue3'])
		assert.deepEqual(schema.execute(input), success(input))
	assert.deepEqual(v.templateLiteral([])
		.execute(''), success(''))
	assert.equal(v.templateLiteral([])
		.execute(undefined).ok, false)
	assert.equal(v.templateLiteral([p.boolean])
		.execute('false').ok, true)
	assert.equal(v.templateLiteral([p.boolean])
		.execute(false).ok, false)
	assert.deepEqual(v.templateLiteral([p.number, 'px'])
		.execute('bad'), failure([{ path: [], cause: { code: 'notTemplateLiteral', payload: { value: 'bad', template: '`${number}px`' } } }]))
})
it('matches flat adjacency, all-string normalization and leftmost delimiter semantics', () => {
	const adjacent = v.templateLiteral([p.number, p.string, p.string])
	assert.equal(adjacent.execute('1').ok, false)
	assert.deepEqual(adjacent.execute('1x'), success('1x'))
	assert.equal(adjacent.execute('-12').ok, false)
	assert.deepEqual(v.templateLiteral([p.string, p.string])
		.execute(''), success(''))
	assert.equal(v.templateLiteral([p.string, 'x', p.number])
		.execute('axbx1').ok, false)
	assert.equal(v.templateLiteral([p.string, 'x', p.number])
		.execute('ax1').ok, true)
	assert.equal(v.templateLiteral([p.string, p.number])
		.execute('💡1').ok, false)
	assert.deepEqual(v.templateLiteral(['\u0000', p.number, '\u0000'])
		.execute('\u00001\u0000'), success('\u00001\u0000'))
})
it('matches compiler number and bigint grammar rather than parse operations', () => {
	const n = v.templateLiteral([p.number])
	const b = v.templateLiteral([p.bigint])
	for (const input of [' ', '+42', '01', '1e3', '0x10'])
		assert.equal(n.execute(input).ok, true, input)
	for (const input of ['', '-0x10', 'Infinity', 'NaN', '1_000', '1e999'])
		assert.equal(n.execute(input).ok, false, input)
	for (const input of ['0', '-0', '-0x10', '0B11', '123'])
		assert.equal(b.execute(input).ok, true, input)
	for (const input of ['', '01', '+1', '1n', '1_000', ' 1', '1\n'])
		assert.equal(b.execute(input).ok, false, input)
	// Numeric literal is absorbed by number before interpolation; a string literal is not.
	assert.equal(v.templateLiteral([p.number, [p.number, 12]])
		.execute('-4212').ok, false)
	assert.equal(v.templateLiteral([p.number, [p.number, '12']])
		.execute('-4212').ok, true)
})
it('snapshots nested arrays and user descriptors without retaining the caller objects', () => {
	const slot: { kind: 'number' } = { kind: 'number' }
	const alternatives: ['px', 'em'] = ['px', 'em']
	const parts = [slot, alternatives] as const
	const schema = v.templateLiteral(parts)
	const snapshot = schema.definition.steps[0]!.params[0] as readonly unknown[]
	assert.notEqual(snapshot, parts)
	assert(Object.isFrozen(snapshot))
	assert(Object.isFrozen(snapshot[0]))
	assert(Object.isFrozen(snapshot[1]))
	assert.notEqual(snapshot[0], slot)
	assert.notEqual(snapshot[1], alternatives)
	Object.defineProperty(slot, 'kind', { value: 'bigint' })
	Object.defineProperty(alternatives, 0, { value: 'bad' })
	assert.deepEqual(schema.execute('1.2px'), success('1.2px'))
	assert.equal(schema.execute('12bad').ok, false)
	assert(Object.isFrozen(p))
	assert(Object.isFrozen(p.number))
	let reads = 0
	const accessor = { get kind(): 'number' {
		reads++
		return 'number'
	} }
	assert.equal(v.templateLiteral([accessor])
		.execute('12').ok, true)
	assert.equal(reads, 1)
})
it('rejects invalid configuration and bounds the expansion before allocation', () => {
	const configure = templateLiteral as (...args: unknown[]) => unknown
	const sparse: unknown[] = []
	sparse.length = 1
	for (const args of [[], [[], []], [null], [[Symbol('unsupported')]], [[NaN]], [[Infinity]], [[[]]], [[[['x']]]], [[{ kind: 'bad' }]], [sparse], [[sparse]]])
		assert.throws(() => configure(...args), TypeError)
	const alternatives = Array.from({ length: 101 }, (_, i) => String(i))
	assert.throws(() => configure([alternatives, alternatives]), /10000/)
	const boundary = alternatives.slice(0, 100) as [string, ...string[]]
	assert.equal(v.templateLiteral([boundary, '-', boundary])
		.execute('99-99').ok, true)
})
