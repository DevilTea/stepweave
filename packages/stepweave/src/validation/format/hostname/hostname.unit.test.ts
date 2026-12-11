import type { Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { hostname } from './hostname'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
it('accepts only the configured format and retains original text', () => {
	const step = hostname()
	for (const value of ['localhost', 'a.', '123.example', 'xn--bcher-kva.example', 'a-b.Example', ['a'.repeat(63), 'a'.repeat(63), 'a'.repeat(63), 'a'.repeat(61)].join('.'), `${['a'.repeat(63), 'a'.repeat(63), 'a'.repeat(63), 'a'.repeat(61)].join('.')}.`]) assert.deepEqual(step.run(success(value)), success(value))
	for (const value of ['', '.', 'a..b', '-a', 'a-', 'a_b', 'a.123', '127.0.0.1', 'bücher.example', 'a'.repeat(64), ['a'.repeat(63), 'a'.repeat(63), 'a'.repeat(63), 'a'.repeat(62)].join('.'), 'example.com..', 'a\n']) assert.deepEqual(step.run(success(value)), failure([{ path: [], cause: { code: 'notHostname', payload: { value } } }]))
	assert.equal(step.definition.operation, 'hostname')
	assert.equal(step.definition.mode, 'sync')
	assert.deepEqual(step.definition.params, [])
	assert.deepEqual(step.definition.failures, ['notHostname'])
})
it('retains the exact dependent input and failure payload', () => {
	const direct = hostname()
		.run(success('localhost' as const))
	const v = createBuilder({ hostname })
	const p = v.input<'localhost'>()
		.hostname()
	type _Direct = Check<Eq<typeof direct, Result<'localhost', Issues<{ readonly code: 'notHostname', readonly payload: { value: 'localhost' } }>>>>
	type _Fluent = Check<Eq<ReturnType<typeof p.execute>, typeof direct>>
	assert.deepEqual(p.execute('localhost'), direct)
	if (false) {
		hostname()
			// @ts-expect-error requires string input
			.run(success(1))
		v.input<number>()
		// @ts-expect-error requires string receiver
			.hostname()
	}
})
