import type { ErrorOf, Output } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { failure, success } from '../../../index'
import { never } from './never'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
type _Output = Check<Eq<Output<ReturnType<typeof never>>, never>>
type _Error = Check<Eq<ErrorOf<ReturnType<typeof never>>, Issues<{ readonly code: 'neverAccepted', readonly payload: { value: unknown } }>>>

it('rejects every value with the original payload', () => {
	const step = never()
	for (const value of [0, -0, Number.NaN, Infinity, 1n, true, false, '', null, undefined, {}, [], Symbol('x'), () => 1]) {
		const result = step.run(success(value))
		assert.deepEqual(result, failure([{ path: [], cause: { code: 'neverAccepted', payload: { value } } }]))
		assert.ok(!result.ok && Object.is(result.error[0].cause.payload.value, value))
	}
})

it('declares its exact own failure inventory', () => {
	const definition = never().definition
	assert.equal(definition.mode, 'sync')
	assert.equal(definition.operation, 'never')
	assert.deepEqual(definition.params, [])
	assert.deepEqual(definition.failures, ['neverAccepted'])
	assert.equal(definition.failureDocs?.neverAccepted?.description, 'No value is accepted')
})
