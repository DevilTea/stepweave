import assert from 'node:assert/strict'
import fc from 'fast-check'
import { it } from 'vitest'
import { success } from '../../../index'
import { slice } from './slice'

it('matches native string and array slice for generated bounds', () => {
	const bound = fc.oneof(fc.integer(), fc.double(), fc.constant(undefined))
	fc.assert(fc.property(fc.string(), fc.array(fc.integer()), bound, bound, (text, array, start, end) => {
		const step = slice(start, end)
		assert.deepEqual(step.run(success(text)), success(text.slice(start, end)))
		assert.deepEqual(step.run(success(array)), success(array.slice(start, end)))
	}), { seed: 20261211, numRuns: 200 })
})
it('retains sparse holes, creates fresh arrays, and accepts omitted bounds', () => {
	const source: number[] = []
	source.length = 2
	source[1] = 7
	const r = slice()
		.run(success(source))
	assert(r.ok)
	assert.notEqual(r.value, source)
	assert.equal(Object.hasOwn(r.value, 0), false)
	assert.equal(r.value[1], 7)
	assert.deepEqual(slice(-2)
		.run(success('hello')), success('lo'))
})
it('rejects nonnumeric bounds and excess configuration arguments', () => {
	const configure = slice as (...args: unknown[]) => unknown
	for (const args of [['1'], [null], [0, '1'], [0, 1, 2]]) assert.throws(() => configure(...args), TypeError)
})
