import assert from 'node:assert/strict'
import { it } from 'vitest'
import { success } from '../../../index'
import { trim } from './trim'

it('trim boundary', () => {
	assert.deepEqual(trim()
		.run(success('  a \n')), success('a'))
})
