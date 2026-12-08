import assert from 'node:assert/strict'
import { it } from 'vitest'
import { success } from '../../../index'
import { literal } from './literal'

it('literal boundary', () => {
	assert.deepEqual(literal(NaN)
		.run(success(NaN)), success(NaN))
})
