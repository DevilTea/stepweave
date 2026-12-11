/* eslint-disable style/newline-per-chained-call -- Negative type contracts keep each diagnostic on its asserted line. */
import type { Own, Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { createPipeline } from '../../../internal/pipeline'
import { endsWith } from './endsWith'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T

interface Cause<V, S, P> { notEndsWith: { value: V, suffix: S, endPosition: P } }

it('uses native string positions and reports the exact configured parameters', () => {
	for (const value of ['', 'ab', 'zab', 'abz', '😀ab']) {
		for (const search of ['', 'ab', 'z', '😀']) {
			for (const pos of [undefined, -Infinity, -1.5, 0, 1, 2, 4, Infinity, NaN]) {
				const result = endsWith(search, pos).run(success(value))
				assert.equal(result.ok, value.endsWith(search, pos))
				if (result.ok)
					assert.equal(result.value, value)
				else
					assert.deepEqual(result, failure([{ path: [], cause: { code: 'notEndsWith', payload: { value, suffix: search, endPosition: pos } } }]))
			}
		}
	}
	const step = endsWith('ab', 2)
	assert.deepEqual(step.definition.params, ['ab', 2])
	assert.deepEqual(step.definition.failures, ['notEndsWith'])
	assert.deepEqual(step.run(success('abz')), success('abz'))
})

it('infers literal and optional parameters consistently', () => {
	const b = createBuilder({ endsWith })
	const direct = endsWith('ab', 2).run(success('abz' as const))
	const p = b.input<'abz'>().endsWith('ab', 2)
	type _Direct = Check<Eq<typeof direct, Result<'abz', Issues<Own<Cause<'abz', 'ab', 2>>>>>>
	type _Fluent = Check<Eq<ReturnType<typeof p.execute>, typeof direct>>
	assert.deepEqual(p.execute('abz'), direct)
	assert.deepEqual(createPipeline({ mode: 'sync', steps: [endsWith('ab', 2)] }).execute('abz'), direct)
	const omitted = b.input<string>().endsWith('ab')
	type _Omitted = Check<Eq<ReturnType<typeof omitted.execute>, Result<string, Issues<Own<Cause<string, 'ab', undefined>>>>>>
	const explicit = b.input<string>().endsWith('ab', undefined)
	type _Explicit = Check<Eq<ReturnType<typeof explicit.execute>, ReturnType<typeof omitted.execute>>>
	assert.deepEqual(omitted.execute('x'), failure([{ path: [], cause: { code: 'notEndsWith', payload: { value: 'x', suffix: 'ab', endPosition: undefined } } }]))
	assert.deepEqual(explicit.execute('x'), omitted.execute('x'))
	const params: [string, number?] = ['ab']
	const optional = b.input<string>().endsWith(...params)
	type _Optional = Check<Eq<ReturnType<typeof optional.execute>, Result<string, Issues<Own<Cause<string, string, number | undefined>>>>>>
	assert.equal(optional.execute('ab').ok, true)
	if (false) {
		// @ts-expect-error requires string receiver
		b.input<number>().endsWith('ab')
		// @ts-expect-error requires string search
		endsWith(1)
		// @ts-expect-error requires numeric position
		endsWith('ab', '1')
	}
})
