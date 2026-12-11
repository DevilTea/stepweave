import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, success } from '../../../index'
import { mapValues } from './mapValues'

it('maps values, retains keys, snapshots entries and propagates exceptions', () => {
	const v = createBuilder({ mapValues })
	const source = new Map([['a', 1], ['b', 2]])
	assert.deepEqual(v.input<Map<string, number>>()
		.mapValues((value, key, index, receiver) => {
			assert.equal(receiver, source)
			if (index === 0)
				receiver.set('b', 9)
			return key + value + index
		})
		.execute(source), success(new Map([['a', 'a10'], ['b', 'b21']])))
	const bad = mapValues as (...args: unknown[]) => unknown
	assert.throws(() => bad(null), TypeError)
	assert.throws(() => bad(() => 0, {}), TypeError)
	const error = new Error('mapper')
	assert.throws(() => v.input<Map<string, number>>()
		.mapValues(() => { throw error })
		.execute(source), e => e === error)
})
