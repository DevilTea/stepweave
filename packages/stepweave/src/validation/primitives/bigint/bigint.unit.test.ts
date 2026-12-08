import type { ErrorOf, Output } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { failure, success } from '../../../index'
import { bigint } from './bigint'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
type _Output = Check<Eq<Output<ReturnType<typeof bigint>>, bigint>>
type _Error = Check<Eq<ErrorOf<ReturnType<typeof bigint>>, Issues<{ readonly code: 'notBigint', readonly payload: { value: unknown } }>>>

it('accepts bigint without changing the value', () => {
	const step = bigint()
	for (const value of [0n, -1n, 123456789012345678901234567890n]) {
		const result = step.run(success(value))
		assert.ok(result.ok && Object.is(result.value, value))
	}
})

it('rejects non-bigint values with the original payload', () => {
	const step = bigint()
	for (const value of [1, '1', true, null, undefined, {}, [], new Object(1n), Symbol('bigint')]) {
		const result = step.run(success(value))
		assert.deepEqual(result, failure([{ path: [], cause: { code: 'notBigint', payload: { value } } }]))
		assert.ok(!result.ok && Object.is(result.error[0].cause.payload.value, value))
	}
})

it('declares its exact own failure inventory', () => {
	const definition = bigint().definition
	assert.equal(definition.mode, 'sync')
	assert.equal(definition.operation, 'bigint')
	assert.deepEqual(definition.params, [])
	assert.deepEqual(definition.failures, ['notBigint'])
	assert.equal(definition.failureDocs?.notBigint?.description, 'Expected bigint')
})
