import type { Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { safeInteger } from './safeInteger'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
interface Cause<V> { readonly code: 'notSafeInteger', readonly payload: { value: V } }

it('accepts matching numeric values without changing identity', () => {
	const step = safeInteger()
	for (const value of [0, -0, 1, -1, Number.MAX_SAFE_INTEGER, Number.MIN_SAFE_INTEGER]) {
		const result = step.run(success(value))
		assert.ok(result.ok && Object.is(result.value, value))
	}
})

it('rejects nonmatching numbers with their original value', () => {
	const step = safeInteger()
	for (const value of [0.5, -0.5, Number.MAX_SAFE_INTEGER + 1, Number.MIN_SAFE_INTEGER - 1, NaN, Infinity, -Infinity]) {
		const result = step.run(success(value))
		assert.deepEqual(result, failure([{ path: [], cause: { code: 'notSafeInteger', payload: { value } } }]))
		assert.ok(!result.ok && Object.is(result.error[0].cause.payload.value, value))
	}
	assert.equal(step.definition.operation, 'safeInteger')
	assert.equal(step.definition.mode, 'sync')
	assert.deepEqual(step.definition.params, [])
	assert.deepEqual(step.definition.failures, ['notSafeInteger'])
})

it('preserves the dependent input type through direct and inferred fluent usage', () => {
	const step = safeInteger()
	const direct = step.run(success(2 as const))
	const fluent = createBuilder({ mode: 'sync', methods: { safeInteger } })
	const f = fluent.input<2>()
		.safeInteger()
	type _Direct = Check<Eq<typeof direct, Result<2, Issues<Cause<2>>>>>
	type _Fluent = Check<Eq<ReturnType<typeof f.execute>, typeof direct>>
	assert.deepEqual(f.execute(2), direct)
	if (false) {
		// @ts-expect-error requires number input
		step.run(success(1n))
		const _unknown = fluent.input()
		// @ts-expect-error unknown input is not yet a number
		_unknown.safeInteger()
	}
})
