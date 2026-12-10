/* eslint-disable style/newline-per-chained-call -- Negative type contracts keep each diagnostic on its asserted line. */
import type { Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { createPipeline } from '../../../internal/pipeline'
import { minLength } from './minLength'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T

it('uses native comparisons and snapshots the measured property once', () => {
	for (const measured of [-Infinity, -1, -0, 0, 0.5, 2, 3, 4, Infinity, NaN]) {
		for (const bound of [-Infinity, -1, -0, 0, 0.5, 3, Infinity, NaN]) {
			let reads = 0
			const value = { get length() {
				reads++
				return measured
			} }
			const step = minLength(bound)
			const result = step.run(success(value))
			assert.equal(reads, 1)
			if (measured >= bound) {
				assert.ok(result.ok)
				assert.equal(result.value, value)
			}
			else {
				assert.deepEqual(result, failure([{ path: [], cause: { code: 'notMinLength', payload: { value, minimum: bound, length: measured } } }]))
			}
			assert.equal(reads, 1)
		}
	}
	const step = minLength(3)
	assert.equal(step.definition.operation, 'minLength')
	assert.deepEqual(step.definition.params, [3])
	assert.deepEqual(step.definition.failures, ['notMinLength'])
	const value = { get length(): number {
		throw new Error('getter')
	} }
	assert.throws(() => step.run(success(value)), /getter/)
})

it('infers input identity and literal bound in direct, fluent and pipeline usage', () => {
	const value = ['a', 'b', 'c'] as const
	const direct = minLength(3).run(success(value))
	const b = createBuilder({ minLength })
	const fluent = b.input<typeof value>().minLength(3)
	const pipeline = createPipeline({ mode: 'sync', steps: [minLength(3)] })
	type _Direct = Check<Eq<typeof direct, Result<typeof value, Issues<{ readonly code: 'notMinLength', readonly payload: { value: typeof value, minimum: 3, length: number } }>>>>
	type _Fluent = Check<Eq<ReturnType<typeof fluent.execute>, typeof direct>>
	assert.deepEqual(fluent.execute(value), direct)
	assert.deepEqual(pipeline.execute(value), direct)
	if (false) {
		// @ts-expect-error requires numeric measurement
		minLength(3).run(success({ length: '3' }))
		// @ts-expect-error incompatible input
		b.input<Set<number>>().minLength(3)
		// @ts-expect-error number bound only
		minLength(3n)
	}
})

it('uses structural length rather than Unicode character counts or occupied slots', () => {
	assert.deepEqual(minLength(2).run(success('😀')), success('😀'))
	const sparse = Array.from({ length: 0 })
	sparse.length = 2
	assert.equal(minLength(2).run(success(sparse)).ok, true)
	assert.equal(minLength(2).run(success(new Uint8Array(2))).ok, true)
	assert.equal(minLength(2).run(success((a: unknown, b: unknown) => [a, b])).ok, true)
})
