import type { Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { ulid } from './ulid'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
it('accepts only the configured format and retains original text', () => {
	const step = ulid()
	for (const value of ['7ZZZZZZZZZZZZZZZZZZZZZZZZZ', '0aaaaaaaaaaaaaaaaaaaaaaaaa', '01ARZ3NDEKTSV4RRFFQ69G5FAV']) assert.deepEqual(step.run(success(value)), success(value))
	for (const value of ['8ZZZZZZZZZZZZZZZZZZZZZZZZZ', '0IIIIIIIIIIIIIIIIIIIIIIIII', '0LLLLLLLLLLLLLLLLLLLLLLLLL', '0OOOOOOOOOOOOOOOOOOOOOOOOO', '0UUUUUUUUUUUUUUUUUUUUUUUUU', '0000000000000000000000000', '000000000000000000000000000']) assert.deepEqual(step.run(success(value)), failure([{ path: [], cause: { code: 'notUlid', payload: { value } } }]))
	assert.equal(step.definition.operation, 'ulid')
	assert.equal(step.definition.mode, 'sync')
	assert.deepEqual(step.definition.params, [])
	assert.deepEqual(step.definition.failures, ['notUlid'])
})
it('retains the exact dependent input and failure payload', () => {
	const direct = ulid()
		.run(success('7ZZZZZZZZZZZZZZZZZZZZZZZZZ' as const))
	const v = createBuilder({ ulid })
	const p = v.input<'7ZZZZZZZZZZZZZZZZZZZZZZZZZ'>()
		.ulid()
	type _Direct = Check<Eq<typeof direct, Result<'7ZZZZZZZZZZZZZZZZZZZZZZZZZ', Issues<{ readonly code: 'notUlid', readonly payload: { value: '7ZZZZZZZZZZZZZZZZZZZZZZZZZ' } }>>>>
	type _Fluent = Check<Eq<ReturnType<typeof p.execute>, typeof direct>>
	assert.deepEqual(p.execute('7ZZZZZZZZZZZZZZZZZZZZZZZZZ'), direct)
	if (false) {
		ulid()
			// @ts-expect-error requires string input
			.run(success(1))
		v.input<number>()
		// @ts-expect-error requires string receiver
			.ulid()
	}
})
