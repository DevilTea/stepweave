/* eslint-disable style/newline-per-chained-call -- Negative type contracts keep each diagnostic on its asserted line. */
import type { Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import type { MeasurementKey } from '../shared'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { createPipeline } from '../../../internal/pipeline'
import { notEmpty } from './notEmpty'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T

it('selects only the configured measurement with a single read', () => {
	for (const key of ['length', 'size'] as const) {
		for (const observed of [-Infinity, -1, -0, 0, 0.5, 1, Infinity, NaN]) {
			let reads = 0
			const value = {
				get length() {
					assert.equal(key, 'length')
					reads++
					return observed
				},
				get size() {
					assert.equal(key, 'size')
					reads++
					return observed
				},
			}
			const result = notEmpty(key).run(success(value))
			assert.equal(reads, 1)
			if (observed > 0) {
				assert.ok(result.ok)
				assert.equal(result.value, value)
			}
			else {
				assert.deepEqual(result, failure([{ path: [], cause: { code: 'notNonEmpty', payload: { value, property: key, observed } } }]))
			}
			assert.equal(reads, 1)
		}
	}
	const both = { length: 1, size: 0 }
	const sizeOnly: { size: number } = both
	assert.equal(notEmpty('size').run(success(sizeOnly)).ok, false)
	assert.equal(notEmpty('length').run(success(both)).ok, true)
	const step = notEmpty('size')
	assert.deepEqual(step.definition.params, ['size'])
	assert.deepEqual(step.definition.failures, ['notNonEmpty'])
	assert.equal(step.definition.operation, 'notEmpty')
	assert.throws(() => step.run(success({ get size(): number {
		throw new Error('getter')
	} })), /getter/)
})

it('infers the selected key, preserves input and rejects incompatible direct/fluent calls', () => {
	const value = new Set<number>([1])
	const direct = notEmpty('size').run(success(value))
	const b = createBuilder({ notEmpty })
	const fluent = b.input<typeof value>().notEmpty('size')
	const pipeline = createPipeline({ mode: 'sync', steps: [notEmpty('size')] })
	type _Direct = Check<Eq<typeof direct, Result<typeof value, Issues<{ readonly code: 'notNonEmpty', readonly payload: { value: typeof value, property: 'size', observed: number } }>>>>
	type _Fluent = Check<Eq<ReturnType<typeof fluent.execute>, typeof direct>>
	assert.deepEqual(fluent.execute(value), direct)
	assert.deepEqual(pipeline.execute(value), direct)
	const both = { length: 1, size: 0 }
	function checkKey(key: MeasurementKey) {
		assert.deepEqual(b.input<typeof both>().notEmpty(key).execute(both), notEmpty(key).run(success(both)))
		if (false) {
			// @ts-expect-error union key requires both
			notEmpty(key).run(success(''))
			// @ts-expect-error union key requires both
			b.input<string>().notEmpty(key)
		}
	}
	checkKey('length')
	checkKey('size')
	if (false) {
		// @ts-expect-error incorrect capability
		notEmpty('size').run(success(''))
		// @ts-expect-error incorrect capability
		b.input<Set<number>>().notEmpty('length')
		// @ts-expect-error no measurement
		b.input<number>().notEmpty('size')
		// @ts-expect-error no default
		notEmpty()
		// @ts-expect-error unsupported property
		notEmpty('count')
	}
})
