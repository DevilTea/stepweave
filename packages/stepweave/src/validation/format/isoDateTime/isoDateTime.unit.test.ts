import type { Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { isoDateTime } from './isoDateTime'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
it('validates the profile and retains original text', () => {
	const step = isoDateTime()
	for (const value of ['0000-02-29T24:00:00,00+23:59', '2000-02-29T00:00:00', '2024-01-01T12:34:56.123456789Z', '2024-01-01T00:00:00-00:30']) assert.deepEqual(step.run(success(value)), success(value))
	for (const value of ['1900-02-29T00:00:00Z', '2024-01-01T12:34:56+24:00', '2024-01-01T24:00:00.1', '2024-01-01T12:34:60Z', '2024-01-01t12:34:56z', '2024-01-01 12:34:56', '2024-01-01T12:34:56+00:60', '2024-01-01T12:34:56Z\n']) assert.deepEqual(step.run(success(value)), failure([{ path: [], cause: { code: 'notIsoDateTime', payload: { value } } }]))
	assert.deepEqual(step.definition.params, [])
	assert.deepEqual(step.definition.failures, ['notIsoDateTime'])
})
it('retains precise dependent input and failure', () => {
	const direct = isoDateTime()
		.run(success('0000-02-29T24:00:00,00+23:59' as const))
	const v = createBuilder({ isoDateTime })
	const p = v.input<'0000-02-29T24:00:00,00+23:59'>()
		.isoDateTime()
	type _Direct = Check<Eq<typeof direct, Result<'0000-02-29T24:00:00,00+23:59', Issues<{ readonly code: 'notIsoDateTime', readonly payload: { value: '0000-02-29T24:00:00,00+23:59' } }>>>>
	type _Fluent = Check<Eq<ReturnType<typeof p.execute>, typeof direct>>
	assert.deepEqual(p.execute('0000-02-29T24:00:00,00+23:59'), direct)
	if (false) {
		v.input<number>()
		// @ts-expect-error requires string receiver
			.isoDateTime()
	}
})
