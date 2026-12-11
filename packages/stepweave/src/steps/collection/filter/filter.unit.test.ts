import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, success } from '../../../index'
import { filter } from './filter'

it('narrows, skips holes, snapshots Set membership and rejects malformed predicates', () => {
	const v = createBuilder({ filter })
	const source: (number | string)[] = []
	source.length = 4
	source[1] = 1
	source[3] = 'x'
	const calls: number[] = []
	const p = v.input<(number | string)[]>()
		.filter((item, index, receiver) => {
			assert.equal(receiver, source)
			calls.push(index)
			return typeof item === 'number'
		})
	assert.deepEqual(p.execute(source), success([1]))
	assert.deepEqual(calls, [1, 3])
	const set = new Set([1, 2])
	assert.deepEqual(v.input<Set<number>>()
		.filter((item, index, receiver) => {
			if (index === 0)
				receiver.add(3)
			return item > 0
		})
		.execute(set), success(new Set([1, 2])))
	const bad = filter as (...args: unknown[]) => ReturnType<typeof filter>
	assert.throws(() => bad(null), TypeError)
	assert.throws(() => bad(() => true, {}), TypeError)
	const wrong = bad(() => 1)
	assert.throws(() => wrong.run(success([1])), TypeError)
	assert.throws(() => wrong.run(success(new Set([1]))), TypeError)
	const error = new Error('predicate')
	assert.throws(() => v.input<number[]>()
		.filter(() => { throw error })
		.execute([1]), e => e === error)
})
