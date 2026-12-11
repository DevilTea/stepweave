import type { Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { nanoid } from './nanoid'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
it('accepts only the configured format and retains original text', () => {
	const step = nanoid()
	for (const value of ['a', 'A_-9', 'V1StGXR8_Z5jdHi6B-myT', 'a'.repeat(1000)]) assert.deepEqual(step.run(success(value)), success(value))
	for (const value of ['', 'a b', 'a\n', 'é', 'a+', 'a/']) assert.deepEqual(step.run(success(value)), failure([{ path: [], cause: { code: 'notNanoid', payload: { value } } }]))
	assert.equal(step.definition.operation, 'nanoid')
	assert.equal(step.definition.mode, 'sync')
	assert.deepEqual(step.definition.params, [])
	assert.deepEqual(step.definition.failures, ['notNanoid'])
})
it('retains the exact dependent input and failure payload', () => {
	const direct = nanoid()
		.run(success('a' as const))
	const v = createBuilder({ nanoid })
	const p = v.input<'a'>()
		.nanoid()
	type _Direct = Check<Eq<typeof direct, Result<'a', Issues<{ readonly code: 'notNanoid', readonly payload: { value: 'a' } }>>>>
	type _Fluent = Check<Eq<ReturnType<typeof p.execute>, typeof direct>>
	assert.deepEqual(p.execute('a'), direct)
	if (false) {
		nanoid()
			// @ts-expect-error requires string input
			.run(success(1))
		v.input<number>()
		// @ts-expect-error requires string receiver
			.nanoid()
	}
})
