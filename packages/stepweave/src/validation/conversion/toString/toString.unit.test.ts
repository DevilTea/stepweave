import assert from 'node:assert/strict'
import { it } from 'vitest'
import { failure, success } from '../../../index'
import { toString } from './toString'

it('toString contract and edge cases', () => {
	for (const value of [null, undefined, Symbol('x'), {}, [], false, 42n, -0, NaN]) {
		assert.deepEqual(toString()
			.run(success(value)), success(String(value)))
	}
	const obj = { [Symbol.toPrimitive]: () => 'primitive', toString: () => 'method' }
	assert.deepEqual(toString()
		.run(success(obj)), success('primitive'))
	for (const radix of [2, 10, 16, 36]) {
		for (const value of [255, -42, 1.5, NaN, Infinity, 255n, -42n]) {
			assert.deepEqual(toString(radix)
				.run(success(value)), success(value.toString(radix)))
		}
	}
	for (const radix of [1, 37, NaN, Infinity, 2.5])
		assert.throws(() => toString(radix), TypeError)
	const thrown = Symbol('thrown')
	const value = { [Symbol.toPrimitive]() {
		throw thrown
	} }
	assert.deepEqual(toString()
		.run(success(value)), failure([{ path: [], cause: { code: 'conversionFailed', payload: { value, error: thrown } } }]))
})
