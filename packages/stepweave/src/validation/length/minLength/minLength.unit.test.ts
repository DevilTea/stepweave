import assert from 'node:assert/strict'
import { it } from 'vitest'
import { success } from '../../../index'
import { minLength } from './minLength'

it('minLength boundary', () => {
	assert.deepEqual(minLength(2)
		.run(success('ab')), success('ab'))
})
