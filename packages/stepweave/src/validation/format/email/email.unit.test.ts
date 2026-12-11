import type { Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { email } from './email'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
it('validates the profile and retains original text', () => {
	const step = email()
	for (const value of ['a@localhost', 'Alice+tag@example.com', 'o\'neill@xn--bcher-kva.example']) assert.deepEqual(step.run(success(value)), success(value))
	for (const value of ['a..b@example.com', '.a@example.com', 'a.@example.com', 'a@foo.123', 'a@example.com.', 'a@[127.0.0.1]', 'ü@example.com', '"a b"@example.com', 'a@a_b', 'a@@example.com', 'a@example.com\n', '']) assert.deepEqual(step.run(success(value)), failure([{ path: [], cause: { code: 'notEmail', payload: { value } } }]))
	assert.deepEqual(step.definition.params, [])
	assert.deepEqual(step.definition.failures, ['notEmail'])
})
it('retains precise dependent input and failure', () => {
	const direct = email()
		.run(success('a@localhost' as const))
	const v = createBuilder({ email })
	const p = v.input<'a@localhost'>()
		.email()
	type _Direct = Check<Eq<typeof direct, Result<'a@localhost', Issues<{ readonly code: 'notEmail', readonly payload: { value: 'a@localhost' } }>>>>
	type _Fluent = Check<Eq<ReturnType<typeof p.execute>, typeof direct>>
	assert.deepEqual(p.execute('a@localhost'), direct)
	if (false) {
		v.input<number>()
		// @ts-expect-error requires string receiver
			.email()
	}
})
