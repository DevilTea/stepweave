import assert from 'node:assert/strict'
import { it } from 'vitest'
import { failure, success } from '../../../index'
import { string } from '../../../validation'
import { object } from './object'

it('object boundary', () => {
	assert.deepEqual(object({ name: string() })
		.run(success(null)), failure([{ path: [], cause: { code: 'notObject', payload: { value: null } } }]))
})
