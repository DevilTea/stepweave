import assert from 'node:assert/strict'
import fc from 'fast-check'
import { it } from 'vitest'
import { failure, success } from './core'
import { visitIndexed } from './visit'

it('visits in index order and respects fail-fast/collect-all for arbitrary failure patterns', () => {
	fc.assert(fc.property(fc.array(fc.boolean(), { maxLength: 128 }), (flags) => {
		const errors = flags.flatMap((fails, index) => fails ? [index] : [])
		const firstError = errors[0]
		for (const policy of ['fail-fast', 'collect-all'] as const) {
			const visited: number[] = []
			const actual = visitIndexed(flags.length, (index) => {
				visited.push(index)
				return flags[index] ? failure(index) : success(undefined)
			}, policy)
			const expectedCount = policy === 'fail-fast' && firstError !== undefined ? firstError + 1 : flags.length
			assert.deepEqual(visited, Array.from({ length: expectedCount }, (_, index) => index))
			assert.deepEqual(actual, firstError === undefined ? success(undefined) : failure(policy === 'fail-fast' ? [firstError] : errors))
		}
	}), { seed: 20261208, numRuns: 200 })
})
