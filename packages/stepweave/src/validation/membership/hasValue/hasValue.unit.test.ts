/* eslint-disable style/newline-per-chained-call -- Negative type contracts keep each diagnostic on its asserted line. */
import type { Own, Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { createPipeline } from '../../../internal/pipeline'
import { hasValue } from './hasValue'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T

interface Cause<V, E> { notHasValue: { value: V, expected: E } }

it('scans values with SameValueZero and stops at the first match', () => {
	const obj = { id: 1 }
	const map = new Map([['x', obj]])
	assert.deepEqual(hasValue(obj).run(success(map)), success(map))
	assert.deepEqual(hasValue({ id: 1 }).run(success(map)), failure([{ path: [], cause: { code: 'notHasValue', payload: { value: map, expected: { id: 1 } } } }]))
	assert.equal(hasValue(NaN).run(success(new Map([['x', NaN]]))).ok, true)
	assert.equal(hasValue(-0).run(success([0])).ok, true)
	assert.equal(hasValue(1).run(success(new Set([1]))).ok, true)
	assert.equal(hasValue(1).run(success(new Uint8Array([1]))).ok, true)
	assert.equal(hasValue('x').run(success(new Map([['x', 1]]))).ok, false)
	let visits = 0
	let closed = false
	const collection = {
		* values() {
			try {
				visits++
				yield 1
				visits++
				yield 2
				throw new Error('must not reach')
			}
			finally {
				closed = true
			}
		},
	}
	assert.equal(hasValue(2).run(success(collection)).ok, true)
	assert.equal(visits, 2)
	assert.equal(closed, true)
	assert.throws(() => hasValue(3).run(success(collection)), /must not reach/)
	assert.deepEqual(hasValue(2).definition.params, [2])
	assert.deepEqual(hasValue(2).definition.failures, ['notHasValue'])
})

it('preserves original receiver type and intentionally accepts any search operand', () => {
	const b = createBuilder({ hasValue })
	const value: ReadonlyMap<string, number> = new Map([['x', 2]])
	const direct = hasValue(2).run(success(value))
	const p = b.input<ReadonlyMap<string, number>>().hasValue(2)
	type _Direct = Check<Eq<typeof direct, Result<ReadonlyMap<string, number>, Issues<Own<Cause<ReadonlyMap<string, number>, 2>>>>>>
	type _Fluent = Check<Eq<ReturnType<typeof p.execute>, typeof direct>>
	assert.deepEqual(p.execute(value), direct)
	assert.equal(createPipeline({ mode: 'sync', steps: [hasValue(2)] }).execute(value).ok, true)
	assert.equal(b.input<ReadonlyMap<string, number>>().hasValue('unrelated').execute(value).ok, false)
	if (false) {
		// @ts-expect-error no values() capability
		b.input<string>().hasValue(2)
		// @ts-expect-error no iterable values
		hasValue(2).run(success({ values: () => 2 }))
	}
})
