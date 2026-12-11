import assert from 'node:assert/strict'
import { it } from 'vitest'
import { failure, success } from '../../../index'
import { parseBigint } from './parseBigint'

it('parseBigint contract and edge cases', () => {
	for (const value of ['42', ' 42 ', '0xff', '0b11', '01', '+1', '-0', '-1']) {
		assert.deepEqual(parseBigint()
			.run(success(value)), success(BigInt(value)))
	}
	for (const value of ['', ' \t', 'NaN', '1e3', '1.0', '-0x10', '1_000', '12px']) {
		assert.deepEqual(parseBigint()
			.run(success(value)), failure([{ path: [], cause: { code: 'invalidBigintText', payload: { value } } }]))
	}
})
