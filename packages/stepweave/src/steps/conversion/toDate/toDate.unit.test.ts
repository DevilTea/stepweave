import assert from 'node:assert/strict'
import { it } from 'vitest'
import { success } from '../../../index'
import { toDate } from './toDate'

it('toDate contract and edge cases', () => {
	for (const value of ['2024-01-01T00:00:00Z', 'bad', '2024-02-30', 0, -1, 1.9, 8640000000000000, 8640000000000001, Infinity, NaN]) {
		const r = toDate()
			.run(success(value))
		assert(r.ok)
		assert.equal(r.value.getTime(), new Date(value)
			.getTime())
	}
	assert(Number.isNaN(new Date('bad')
		.getTime()))
})
