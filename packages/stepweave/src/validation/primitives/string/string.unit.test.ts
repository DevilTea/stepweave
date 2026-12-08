import assert from 'node:assert/strict'
import { it } from 'vitest'
import { failure, success } from '../../../index'
import { string } from './string'

it('string boundary', () => {
	assert.deepEqual(string()
		.run(success(2)), failure([{ path: [], cause: { code: 'notText', payload: { value: 2 } } }]))
})
