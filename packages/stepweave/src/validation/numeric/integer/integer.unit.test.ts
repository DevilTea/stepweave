import type { Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { integer } from './integer'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
interface Cause<V> { readonly code: 'notInteger', readonly payload: { value: V } }

it('accepts matching numeric values without changing identity', () => {
	const step = integer()
	for (const value of [0, -0, 1, -1, Number.MAX_SAFE_INTEGER + 1, Number.MAX_VALUE]) {
		const result = step.run(success(value))
		assert.ok(result.ok && Object.is(result.value, value))
	}
})

it('rejects nonmatching numbers with their original value', () => {
	const step = integer()
	for (const value of [0.5, -0.5, Number.MIN_VALUE, NaN, Infinity, -Infinity]) {
		const result = step.run(success(value))
		assert.deepEqual(result, failure([{ path: [], cause: { code: 'notInteger', payload: { value } } }]))
		assert.ok(!result.ok && Object.is(result.error[0].cause.payload.value, value))
	}
	assert.equal(step.definition.operation, 'integer')
	assert.equal(step.definition.mode, 'sync')
	assert.deepEqual(step.definition.params, [])
	assert.deepEqual(step.definition.failures, ['notInteger'])
})

it('preserves the dependent input type through direct and inferred fluent usage', () => {
	const step = integer()
	const direct = step.run(success(2 as const))
	const fluent = createBuilder({ mode: 'sync', methods: { integer } })
	const f = fluent.input<2>()
		.integer()
	type _Direct = Check<Eq<typeof direct, Result<2, Issues<Cause<2>>>>>
	type _Fluent = Check<Eq<ReturnType<typeof f.execute>, typeof direct>>
	assert.deepEqual(f.execute(2), direct)
	if (false) {
		// @ts-expect-error requires number input
		step.run(success(1n))
		const _unknown = fluent.input()
		// @ts-expect-error unknown input is not yet a number
		_unknown.integer()
	}
})
