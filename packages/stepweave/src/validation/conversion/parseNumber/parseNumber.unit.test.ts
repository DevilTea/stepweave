import assert from 'node:assert/strict'
import { it } from 'vitest'
import { failure, success } from '../../../index'
import { parseNumber } from './parseNumber'

it('parseNumber contract and edge cases', () => {
	for (const value of ['42', ' 42 ', '0xff', '0b11', '-0', '+1', '1e3', '5.', '01']) {
		assert.deepEqual(parseNumber()
			.run(success(value)), success(Number(value)))
	}
	for (const value of ['', ' \t', 'NaN', 'Infinity', '1e400', '12px', '1_000']) {
		assert.deepEqual(parseNumber()
			.run(success(value)), failure([{ path: [], cause: { code: 'invalidNumberText', payload: { value } } }]))
	}
})
