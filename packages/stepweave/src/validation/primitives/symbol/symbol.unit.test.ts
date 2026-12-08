import type { ErrorOf, Output } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { failure, success } from '../../../index'
import { symbol } from './symbol'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
type _Output = Check<Eq<Output<ReturnType<typeof symbol>>, symbol>>
type _Error = Check<Eq<ErrorOf<ReturnType<typeof symbol>>, Issues<{ readonly code: 'notSymbol', readonly payload: { value: unknown } }>>>

it('accepts symbol without changing the value', () => {
	const step = symbol()
	// eslint-disable-next-line symbol-description -- A symbol without a description is also valid.
	for (const value of [Symbol(), Symbol('x'), Symbol.for('stepweave'), Symbol.iterator]) {
		const result = step.run(success(value))
		assert.ok(result.ok && Object.is(result.value, value))
	}
})

it('rejects non-symbol values with the original payload', () => {
	const step = symbol()
	for (const value of [0, 'symbol', true, 1n, null, undefined, {}, [], new Object(Symbol('boxed'))]) {
		const result = step.run(success(value))
		assert.deepEqual(result, failure([{ path: [], cause: { code: 'notSymbol', payload: { value } } }]))
		assert.ok(!result.ok && Object.is(result.error[0].cause.payload.value, value))
	}
})

it('declares its exact own failure inventory', () => {
	const definition = symbol().definition
	assert.equal(definition.mode, 'sync')
	assert.equal(definition.operation, 'symbol')
	assert.deepEqual(definition.params, [])
	assert.deepEqual(definition.failures, ['notSymbol'])
	assert.equal(definition.failureDocs?.notSymbol?.description, 'Expected symbol')
})
