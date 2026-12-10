import assert from 'node:assert/strict'
import { it } from 'vitest'
import { failure, success } from '../../../index'
import { toBigint } from './toBigint'

it('toBigint contract and edge cases', () => {
	for (const value of ['', '  ', '0x10', '01', '42', true, false, 42, 9007199254740993n, [42]]) {
		assert.deepEqual(toBigint()
			.run(success(value)), success(BigInt(value as string | number | bigint | boolean)))
	}
	for (const value of [null, undefined, '1e3', 'bad', 1.5, Infinity, NaN, Symbol('x')]) {
		const r = toBigint()
			.run(success(value))
		assert(!r.ok)
		assert.equal(r.error[0].cause.code, 'conversionFailed')
		assert.equal(r.error[0].cause.payload.value, value)
	}
	const thrown = Symbol('thrown')
	const obj = { [Symbol.toPrimitive]() {
		throw thrown
	} }
	assert.deepEqual(toBigint()
		.run(success(obj)), failure([{ path: [], cause: { code: 'conversionFailed', payload: { value: obj, error: thrown } } }]))
})
