/* eslint-disable style/newline-per-chained-call -- Negative type contracts keep each diagnostic on its asserted line. */
import type { Own, Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { createPipeline } from '../../../internal/pipeline'
import { has } from './has'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T

interface Cause<V, E> { notHas: { value: V, expected: E } }

it('delegates membership with correct reference and native key equality', () => {
	const key = { id: 1 }
	const map = new Map([[key, 0]])
	assert.deepEqual(has(key).run(success(map)), success(map))
	const other = { id: 1 }
	assert.deepEqual(has(other).run(success(map)), failure([{ path: [], cause: { code: 'notHas', payload: { value: map, expected: other } } }]))
	assert.equal(has(key).run(success(new WeakMap([[key, 1]]))).ok, true)
	assert.equal(has(key).run(success(new WeakSet([key]))).ok, true)
	assert.equal(has(NaN).run(success(new Set([NaN]))).ok, true)
	assert.equal(has(-0).run(success(new Map([[0, undefined]]))).ok, true)
	const custom = {
		has(expected: string) {
			assert.equal(this, custom)
			return expected === 'key'
		},
	}
	assert.deepEqual(has('key').run(success(custom)), success(custom))
	assert.deepEqual(has('key').definition.params, ['key'])
	assert.deepEqual(has('key').definition.failures, ['notHas'])
})

it('infers exact lookup type and constrains the receiver', () => {
	const b = createBuilder({ has })
	const value: ReadonlyMap<string, number> = new Map([['id', 0]])
	const direct = has('id').run(success(value))
	const p = b.input<ReadonlyMap<string, number>>().has('id')
	type _Direct = Check<Eq<typeof direct, Result<ReadonlyMap<string, number>, Issues<Own<Cause<ReadonlyMap<string, number>, 'id'>>>>>>
	type _Fluent = Check<Eq<ReturnType<typeof p.execute>, typeof direct>>
	assert.deepEqual(p.execute(value), direct)
	assert.equal(b.input<ReadonlySet<number>>().has(2).execute(new Set([2])).ok, true)
	assert.equal(createPipeline({ mode: 'sync', steps: [has('id')] }).execute(value).ok, true)
	if (false) {
		// @ts-expect-error key is not compatible
		b.input<Map<string, number>>().has(1)
		// @ts-expect-error key is not compatible
		has(1).run(success(value))
		// @ts-expect-error input does not have has()
		b.input<number[]>().has(1)
		// @ts-expect-error union receiver needs compatible member
		b.input<Set<number> | Map<string, number>>().has(1)
	}
})
