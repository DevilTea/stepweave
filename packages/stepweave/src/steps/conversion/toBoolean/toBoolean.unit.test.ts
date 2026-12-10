import assert from 'node:assert/strict'
import { it } from 'vitest'
import { success } from '../../../index'
import { toBoolean } from './toBoolean'

it('toBoolean contract and edge cases', () => {
	for (const value of ['', 'false', '0', null, undefined, false, true, 0, -0, 0n, NaN, Infinity, [], {}, Symbol('x')]) {
		assert.deepEqual(toBoolean()
			.run(success(value)), success(Boolean(value)))
	}
})
