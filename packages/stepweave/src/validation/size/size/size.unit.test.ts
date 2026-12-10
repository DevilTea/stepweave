/* eslint-disable style/newline-per-chained-call -- Negative type contracts keep each diagnostic on its asserted line. */
import type { Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { createPipeline } from '../../../internal/pipeline'
import { size } from './size'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T

it('uses native comparisons and snapshots the measured property once', () => {
	for (const measured of [-Infinity, -1, -0, 0, 0.5, 2, 3, 4, Infinity, NaN]) {
		for (const bound of [-Infinity, -1, -0, 0, 0.5, 3, Infinity, NaN]) {
			let reads = 0
			const value = { get size() {
				reads++
				return measured
			} }
			const step = size(bound)
			const result = step.run(success(value))
			assert.equal(reads, 1)
			if (measured === bound) {
				assert.ok(result.ok)
				assert.equal(result.value, value)
			}
			else {
				assert.deepEqual(result, failure([{ path: [], cause: { code: 'notSize', payload: { value, expected: bound, size: measured } } }]))
			}
			assert.equal(reads, 1)
		}
	}
	const step = size(3)
	assert.equal(step.definition.operation, 'size')
	assert.deepEqual(step.definition.params, [3])
	assert.deepEqual(step.definition.failures, ['notSize'])
	const value = { get size(): number {
		throw new Error('getter')
	} }
	assert.throws(() => step.run(success(value)), /getter/)
})

it('infers input identity and literal bound in direct, fluent and pipeline usage', () => {
	const value = { size: 3, brand: 'set' } as const
	const direct = size(3).run(success(value))
	const b = createBuilder({ size })
	const fluent = b.input<typeof value>().size(3)
	const pipeline = createPipeline({ mode: 'sync', steps: [size(3)] })
	type _Direct = Check<Eq<typeof direct, Result<typeof value, Issues<{ readonly code: 'notSize', readonly payload: { value: typeof value, expected: 3, size: number } }>>>>
	type _Fluent = Check<Eq<ReturnType<typeof fluent.execute>, typeof direct>>
	assert.deepEqual(fluent.execute(value), direct)
	assert.deepEqual(pipeline.execute(value), direct)
	if (false) {
		// @ts-expect-error requires numeric measurement
		size(3).run(success({ size: '3' }))
		// @ts-expect-error incompatible input
		b.input<string>().size(3)
		// @ts-expect-error number bound only
		size(3n)
	}
})

it('measures native Set/Map entries and Blob bytes', () => {
	assert.equal(size(1).run(success(new Set([1, 1]))).ok, true)
	assert.equal(size(1).run(success(new Map([[1, 'a']]))).ok, true)
	assert.equal(size(4).run(success(new Blob(['😀']))).ok, true)
})
