import type { ErrorOf, Output } from '../../../index'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { success } from '../../../index'
import { unknown } from './unknown'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
type _Output = Check<Eq<Output<ReturnType<typeof unknown>>, unknown>>
type _Error = Check<Eq<ErrorOf<ReturnType<typeof unknown>>, never>>

it('accepts unknown without changing the value', () => {
	const step = unknown()
	for (const value of [0, -0, Number.NaN, Infinity, 1n, true, false, '', null, undefined, {}, [], Symbol('x'), () => 1]) {
		const result = step.run(success(value))
		assert.ok(result.ok && Object.is(result.value, value))
	}
})

it('declares its exact own failure inventory', () => {
	const definition = unknown().definition
	assert.equal(definition.mode, 'sync')
	assert.equal(definition.operation, 'unknown')
	assert.deepEqual(definition.params, [])
	assert.deepEqual(definition.failures, [])
})
