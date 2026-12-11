import assert from 'node:assert/strict'
import { it } from 'vitest'
import { success } from '../../../index'
import { toLength } from './toLength'

it('reads the exact numeric property once without imposing validation', () => {
	let reads = 0
	const input = { get length() {
		reads++
		return -2.5
	} }
	assert.deepEqual(toLength()
		.run(success(input)), success(-2.5))
	assert.equal(reads, 1)
	assert.deepEqual(toLength()
		.run(success({ length: NaN })), success(NaN))
})
it('propagates the original getter exception', () => {
	const error = new Error('getter')
	const input = { get length(): number {
		throw error
	} }
	assert.throws(() => toLength()
		.run(success(input)), e => e === error)
})
