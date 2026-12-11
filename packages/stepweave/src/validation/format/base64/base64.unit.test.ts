import type { Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { base64 } from './base64'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
it('accepts only the configured format and retains original text', () => {
	const step = base64()
	for (const value of ['', 'Zg==', 'Zm8=', 'Zm9v', '+/8=']) assert.deepEqual(step.run(success(value)), success(value))
	for (const value of ['A', 'Zg', 'Zh==', 'Zm9=', 'Zg=', 'Zg===', 'Zg==\n', '-_8=', 'Zg== ']) assert.deepEqual(step.run(success(value)), failure([{ path: [], cause: { code: 'notBase64', payload: { value } } }]))
	assert.equal(step.definition.operation, 'base64')
	assert.equal(step.definition.mode, 'sync')
	assert.deepEqual(step.definition.params, [])
	assert.deepEqual(step.definition.failures, ['notBase64'])
})
it('retains the exact dependent input and failure payload', () => {
	const direct = base64()
		.run(success('Zg==' as const))
	const v = createBuilder({ base64 })
	const p = v.input<'Zg=='>()
		.base64()
	type _Direct = Check<Eq<typeof direct, Result<'Zg==', Issues<{ readonly code: 'notBase64', readonly payload: { value: 'Zg==' } }>>>>
	type _Fluent = Check<Eq<ReturnType<typeof p.execute>, typeof direct>>
	assert.deepEqual(p.execute('Zg=='), direct)
	if (false) {
		base64()
			// @ts-expect-error requires string input
			.run(success(1))
		v.input<number>()
		// @ts-expect-error requires string receiver
			.base64()
	}
})
