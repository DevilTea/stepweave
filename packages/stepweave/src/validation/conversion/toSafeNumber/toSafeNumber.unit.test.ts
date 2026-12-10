import assert from 'node:assert/strict'
import { it } from 'vitest'
import { failure, success } from '../../../index'
import { toSafeNumber } from './toSafeNumber'

it('toSafeNumber contract and edge cases', () => {
	const minimum = BigInt(Number.MIN_SAFE_INTEGER)
	const maximum = BigInt(Number.MAX_SAFE_INTEGER)
	for (const value of [minimum, -1n, 0n, 1n, maximum]) {
		assert.deepEqual(toSafeNumber()
			.run(success(value)), success(Number(value)))
	}
	for (const value of [minimum - 1n, maximum + 1n, 2n ** 2048n]) {
		assert.deepEqual(toSafeNumber()
			.run(success(value)), failure([{ path: [], cause: { code: 'outOfSafeIntegerRange', payload: { value, minimum, maximum } } }]))
	}
})
