import type { Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { isoDate } from './isoDate'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
it('validates the profile and retains original text', () => {
	const step = isoDate()
	for (const value of ['2024-02-29', '0000-02-29', '9999-12-31', '1900-02-28']) assert.deepEqual(step.run(success(value)), success(value))
	for (const value of ['1900-02-29', '2023-02-29', '2024-04-31', '2024-00-01', '2024-01-00', '2024-01-01\n', '+2024-01-01']) assert.deepEqual(step.run(success(value)), failure([{ path: [], cause: { code: 'notIsoDate', payload: { value } } }]))
	assert.deepEqual(step.definition.params, [])
	assert.deepEqual(step.definition.failures, ['notIsoDate'])
})
it('retains precise dependent input and failure', () => {
	const direct = isoDate()
		.run(success('2024-02-29' as const))
	const v = createBuilder({ isoDate })
	const p = v.input<'2024-02-29'>()
		.isoDate()
	type _Direct = Check<Eq<typeof direct, Result<'2024-02-29', Issues<{ readonly code: 'notIsoDate', readonly payload: { value: '2024-02-29' } }>>>>
	type _Fluent = Check<Eq<ReturnType<typeof p.execute>, typeof direct>>
	assert.deepEqual(p.execute('2024-02-29'), direct)
	if (false) {
		v.input<number>()
		// @ts-expect-error requires string receiver
			.isoDate()
	}
})
