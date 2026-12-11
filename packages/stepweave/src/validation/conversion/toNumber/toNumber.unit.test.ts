import assert from 'node:assert/strict'
import { it } from 'vitest'
import { failure, success } from '../../../index'
import { toNumber } from './toNumber'

it('toNumber contract and edge cases', () => {
	for (const value of ['', 'bad', '1e400', null, undefined, false, [], [42], 9007199254740993n, -0]) {
		assert.deepEqual(toNumber()
			.run(success(value)), success(Number(value)))
	}
	const value = Symbol('x')
	const r = toNumber()
		.run(success(value))
	assert(!r.ok)
	assert.equal(r.error[0].cause.code, 'conversionFailed')
	assert.equal(r.error[0].cause.payload.value, value)
	assert(r.error[0].cause.payload.error instanceof TypeError)
	const thrown = {}
	const obj = { [Symbol.toPrimitive]() {
		throw thrown
	} }
	assert.deepEqual(toNumber()
		.run(success(obj)), failure([{ path: [], cause: { code: 'conversionFailed', payload: { value: obj, error: thrown } } }]))
})
