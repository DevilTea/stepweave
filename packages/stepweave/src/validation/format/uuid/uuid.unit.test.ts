import type { Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { uuid } from './uuid'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
it('accepts only the configured format and retains original text', () => {
	const step = uuid()
	for (const value of ['123e4567-e89b-12d3-a456-426614174000', '00000000-0000-0000-0000-000000000000', 'FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF', '123e4567-e89b-12d3-a456-426614174000', '123e4567-e89b-22d3-a456-426614174000', '123e4567-e89b-32d3-a456-426614174000', '123e4567-e89b-42d3-a456-426614174000', '123e4567-e89b-52d3-a456-426614174000', '123e4567-e89b-62d3-a456-426614174000', '123e4567-e89b-72d3-a456-426614174000', '123e4567-e89b-82d3-a456-426614174000']) assert.deepEqual(step.run(success(value)), success(value))
	for (const value of ['123e4567-e89b-92d3-a456-426614174000', '123e4567-e89b-12d3-7456-426614174000', '123e4567e89b12d3a456426614174000', '{123e4567-e89b-12d3-a456-426614174000}', '123e4567-e89b-12d3-a456-426614174000\n']) assert.deepEqual(step.run(success(value)), failure([{ path: [], cause: { code: 'notUuid', payload: { value } } }]))
	assert.equal(step.definition.operation, 'uuid')
	assert.equal(step.definition.mode, 'sync')
	assert.deepEqual(step.definition.params, [])
	assert.deepEqual(step.definition.failures, ['notUuid'])
})
it('retains the exact dependent input and failure payload', () => {
	const direct = uuid()
		.run(success('123e4567-e89b-12d3-a456-426614174000' as const))
	const v = createBuilder({ uuid })
	const p = v.input<'123e4567-e89b-12d3-a456-426614174000'>()
		.uuid()
	type _Direct = Check<Eq<typeof direct, Result<'123e4567-e89b-12d3-a456-426614174000', Issues<{ readonly code: 'notUuid', readonly payload: { value: '123e4567-e89b-12d3-a456-426614174000' } }>>>>
	type _Fluent = Check<Eq<ReturnType<typeof p.execute>, typeof direct>>
	assert.deepEqual(p.execute('123e4567-e89b-12d3-a456-426614174000'), direct)
	if (false) {
		uuid()
			// @ts-expect-error requires string input
			.run(success(1))
		v.input<number>()
		// @ts-expect-error requires string receiver
			.uuid()
	}
})
