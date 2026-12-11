import type { Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { cuid2 } from './cuid2'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
it('accepts only the configured format and retains original text', () => {
	const step = cuid2()
	for (const value of ['a0', 'a'.repeat(32)]) assert.deepEqual(step.run(success(value)), success(value))
	for (const value of ['a', '1a', 'A0', 'a'.repeat(33), 'a0\n', 'a_']) assert.deepEqual(step.run(success(value)), failure([{ path: [], cause: { code: 'notCuid2', payload: { value } } }]))
	assert.equal(step.definition.operation, 'cuid2')
	assert.equal(step.definition.mode, 'sync')
	assert.deepEqual(step.definition.params, [])
	assert.deepEqual(step.definition.failures, ['notCuid2'])
})
it('retains the exact dependent input and failure payload', () => {
	const direct = cuid2()
		.run(success('a0' as const))
	const v = createBuilder({ cuid2 })
	const p = v.input<'a0'>()
		.cuid2()
	type _Direct = Check<Eq<typeof direct, Result<'a0', Issues<{ readonly code: 'notCuid2', readonly payload: { value: 'a0' } }>>>>
	type _Fluent = Check<Eq<ReturnType<typeof p.execute>, typeof direct>>
	assert.deepEqual(p.execute('a0'), direct)
	if (false) {
		cuid2()
			// @ts-expect-error requires string input
			.run(success(1))
		v.input<number>()
		// @ts-expect-error requires string receiver
			.cuid2()
	}
})
