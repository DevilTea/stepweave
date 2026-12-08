import type { ErrorOf, Output } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { failure, success } from '../../../index'
import { number } from './number'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
type _Output = Check<Eq<Output<ReturnType<typeof number>>, number>>
type _Error = Check<Eq<ErrorOf<ReturnType<typeof number>>, Issues<{ readonly code: 'notNumber', readonly payload: { value: unknown } }>>>

it('accepts number without changing the value', () => {
	const step = number()
	for (const value of [0, -0, 1.5, Number.NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1]) {
		const result = step.run(success(value))
		assert.ok(result.ok && Object.is(result.value, value))
	}
})

it('rejects non-number values with the original payload', () => {
	const step = number()
	for (const value of ['1', 1n, true, null, undefined, {}, [], new Object(1), Symbol('number')]) {
		const result = step.run(success(value))
		assert.deepEqual(result, failure([{ path: [], cause: { code: 'notNumber', payload: { value } } }]))
		assert.ok(!result.ok && Object.is(result.error[0].cause.payload.value, value))
	}
})

it('declares its exact own failure inventory', () => {
	const definition = number().definition
	assert.equal(definition.mode, 'sync')
	assert.equal(definition.operation, 'number')
	assert.deepEqual(definition.params, [])
	assert.deepEqual(definition.failures, ['notNumber'])
	assert.equal(definition.failureDocs?.notNumber?.description, 'Expected number')
})
