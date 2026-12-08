import type { ErrorOf, Output } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { failure, success } from '../../../index'
import { boolean } from './boolean'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
type _Output = Check<Eq<Output<ReturnType<typeof boolean>>, boolean>>
type _Error = Check<Eq<ErrorOf<ReturnType<typeof boolean>>, Issues<{ readonly code: 'notBoolean', readonly payload: { value: unknown } }>>>

it('accepts boolean without changing the value', () => {
	const step = boolean()
	for (const value of [true, false]) {
		const result = step.run(success(value))
		assert.ok(result.ok && Object.is(result.value, value))
	}
})

it('rejects non-boolean values with the original payload', () => {
	const step = boolean()
	for (const value of [0, 1, 'true', 'false', 0n, null, undefined, {}, [], new Object(false), Symbol('boolean')]) {
		const result = step.run(success(value))
		assert.deepEqual(result, failure([{ path: [], cause: { code: 'notBoolean', payload: { value } } }]))
		assert.ok(!result.ok && Object.is(result.error[0].cause.payload.value, value))
	}
})

it('declares its exact own failure inventory', () => {
	const definition = boolean().definition
	assert.equal(definition.mode, 'sync')
	assert.equal(definition.operation, 'boolean')
	assert.deepEqual(definition.params, [])
	assert.deepEqual(definition.failures, ['notBoolean'])
	assert.equal(definition.failureDocs?.notBoolean?.description, 'Expected boolean')
})
