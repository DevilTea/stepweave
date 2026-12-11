import assert from 'node:assert/strict'
import { it } from 'vitest'
import { success } from '../../../index'
import { toSize } from './toSize'

it('reads the exact numeric property once without imposing validation', () => {
	let reads = 0
	const input = { get size() {
		reads++
		return -2.5
	} }
	assert.deepEqual(toSize()
		.run(success(input)), success(-2.5))
	assert.equal(reads, 1)
	assert.deepEqual(toSize()
		.run(success({ size: NaN })), success(NaN))
})
it('propagates the original getter exception', () => {
	const error = new Error('getter')
	const input = { get size(): number {
		throw error
	} }
	assert.throws(() => toSize()
		.run(success(input)), e => e === error)
})
