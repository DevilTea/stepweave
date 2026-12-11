import assert from 'node:assert/strict'
import { it } from 'vitest'
import { success } from '../../../index'
import { toKeys } from './toKeys'

it('projects Map and Set in insertion order without changing them', () => {
	const input = new Map([['b', 2], ['a', 1]])
	const step = toKeys()
	assert.deepEqual(step.run(success(input)), success(['b', 'a']))
	assert.deepEqual(step.run(success(new Set([2, 1]))), success([2, 1]))
	assert.deepEqual([...input], [['b', 2], ['a', 1]])
})
it('uses the native array iterator for sparse indices', () => {
	const input: number[] = []
	input.length = 2
	input[1] = 7
	assert.deepEqual(toKeys()
		.run(success(input)), success([0, 1]))
	assert.equal(Object.hasOwn(input, 0), false)
})
it('propagates the original iterator exception', () => {
	const source = [1, 2]
	const error = new Error('iterator')
	Object.defineProperty(source, 'keys', { value() {
		throw error
	} })
	assert.throws(() => toKeys()
		.run(success(source)), e => e === error)
})
