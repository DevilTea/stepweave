import assert from 'node:assert/strict'
import { it } from 'vitest'
import { success } from '../../../index'
import { literal } from '../../../validation'
import { union } from './union'

it('union boundary', () => {
	assert.deepEqual(union([literal('a'), literal('b')])
		.run(success('b')), success('b'))
})
