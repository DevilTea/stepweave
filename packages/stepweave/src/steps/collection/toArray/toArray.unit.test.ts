import assert from 'node:assert/strict'
import { it } from 'vitest'
import { success } from '../../../index'
import { toArray } from './toArray'

it('spreads finite iterables and consumes generators using native semantics', () => {
	function* generate() {
		yield 1
		yield 2
	}
	const step = toArray()
	const generator = generate()
	assert.deepEqual(step.run(success(generator)), success([1, 2]))
	assert.deepEqual(step.run(success(generator)), success([]))
	assert.deepEqual(step.run(success('🙂a')), success(['🙂', 'a']))
	assert.deepEqual(step.run(success(new Map([['a', 2]]))), success([['a', 2]]))
	assert.deepEqual(step.run(success(new Set([2, 1]))), success([2, 1]))
})
it('creates a fresh array and materializes sparse holes', () => {
	const input: number[] = []
	input.length = 2
	input[1] = 7
	const r = toArray()
		.run(success(input))
	assert(r.ok)
	assert.notEqual(r.value, input)
	assert.deepEqual(r.value, [undefined, 7])
	assert.equal(Object.hasOwn(r.value, 0), true)
	assert.equal(Object.hasOwn(input, 0), false)
})
it('propagates original iterator exceptions', () => {
	const error = new Error('iterator')
	const input = { * [Symbol.iterator](): Generator<number> {
		throw error
	} }
	assert.throws(() => toArray()
		.run(success(input)), e => e === error)
})
