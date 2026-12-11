import assert from 'node:assert/strict'
import { it } from 'vitest'
import { failure, success } from '../../../index'
import { parseBoolean } from './parseBoolean'

it('parseBoolean contract and edge cases', () => {
	assert.deepEqual(parseBoolean()
		.run(success('true')), success(true))
	assert.deepEqual(parseBoolean()
		.run(success('false')), success(false))
	for (const value of ['', 'True', 'FALSE', ' true ', '0', '1', 'yes']) {
		assert.deepEqual(parseBoolean()
			.run(success(value)), failure([{ path: [], cause: { code: 'invalidBooleanText', payload: { value } } }]))
	}
})
