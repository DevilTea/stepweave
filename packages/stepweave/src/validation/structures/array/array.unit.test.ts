import assert from 'node:assert/strict'
import { it } from 'vitest'
import { failure, success } from '../../../index'
import { string } from '../../../validation'
import { array } from './array'

it('array boundary', () => {
	assert.deepEqual(array(string())
		.run(success(null)), failure([{ path: [], cause: { code: 'notArray', payload: { value: null } } }]))
})
