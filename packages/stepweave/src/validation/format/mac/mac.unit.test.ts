import type { Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { mac } from './mac'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
it('accepts only the configured format and retains original text', () => {
	const step = mac()
	for (const value of ['00:1A:2B:3C:4D:5E', '00-1A-2B-3C-4D-5E', 'ff:ff:ff:ff:ff:ff']) assert.deepEqual(step.run(success(value)), success(value))
	for (const value of ['00:1A-2B:3C:4D:5E', '001A2B3C4D5E', '00:1a:2b:3c:4d', '00:1a:2b:3c:4d:5g', '00:1a:2b:3c:4d:5e:6f']) assert.deepEqual(step.run(success(value)), failure([{ path: [], cause: { code: 'notMac', payload: { value } } }]))
	assert.equal(step.definition.operation, 'mac')
	assert.equal(step.definition.mode, 'sync')
	assert.deepEqual(step.definition.params, [])
	assert.deepEqual(step.definition.failures, ['notMac'])
})
it('retains the exact dependent input and failure payload', () => {
	const direct = mac()
		.run(success('00:1A:2B:3C:4D:5E' as const))
	const v = createBuilder({ mac })
	const p = v.input<'00:1A:2B:3C:4D:5E'>()
		.mac()
	type _Direct = Check<Eq<typeof direct, Result<'00:1A:2B:3C:4D:5E', Issues<{ readonly code: 'notMac', readonly payload: { value: '00:1A:2B:3C:4D:5E' } }>>>>
	type _Fluent = Check<Eq<ReturnType<typeof p.execute>, typeof direct>>
	assert.deepEqual(p.execute('00:1A:2B:3C:4D:5E'), direct)
	if (false) {
		mac()
			// @ts-expect-error requires string input
			.run(success(1))
		v.input<number>()
		// @ts-expect-error requires string receiver
			.mac()
	}
})
