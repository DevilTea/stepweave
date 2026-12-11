import type { Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { isoTime } from './isoTime'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
it('validates the profile and retains original text', () => {
	const step = isoTime()
	for (const value of ['00:00:00', '23:59:59.123', '24:00:00', '24:00:00,000', '12:34:56,1']) assert.deepEqual(step.run(success(value)), success(value))
	for (const value of ['24:00:00.1', '24:00:01', '23:59:60', '12:60:00', '12:00', '12:34:56.', '12:34:56Z', '12:34:56\n']) assert.deepEqual(step.run(success(value)), failure([{ path: [], cause: { code: 'notIsoTime', payload: { value } } }]))
	assert.deepEqual(step.definition.params, [])
	assert.deepEqual(step.definition.failures, ['notIsoTime'])
})
it('retains precise dependent input and failure', () => {
	const direct = isoTime()
		.run(success('00:00:00' as const))
	const v = createBuilder({ isoTime })
	const p = v.input<'00:00:00'>()
		.isoTime()
	type _Direct = Check<Eq<typeof direct, Result<'00:00:00', Issues<{ readonly code: 'notIsoTime', readonly payload: { value: '00:00:00' } }>>>>
	type _Fluent = Check<Eq<ReturnType<typeof p.execute>, typeof direct>>
	assert.deepEqual(p.execute('00:00:00'), direct)
	if (false) {
		v.input<number>()
		// @ts-expect-error requires string receiver
			.isoTime()
	}
})
