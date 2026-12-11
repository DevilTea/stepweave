/* eslint-disable style/newline-per-chained-call -- Negative type contracts keep each diagnostic on its asserted line. */
import type { Own, Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { createPipeline } from '../../../internal/pipeline'
import { startsWith } from './startsWith'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T

interface Cause<V, S, P> { notStartsWith: { value: V, prefix: S, position: P } }

it('uses native string positions and reports the exact configured parameters', () => {
	for (const value of ['', 'ab', 'zab', 'abz', '😀ab']) {
		for (const search of ['', 'ab', 'z', '😀']) {
			for (const pos of [undefined, -Infinity, -1.5, 0, 1, 2, 4, Infinity, NaN]) {
				const result = startsWith(search, pos).run(success(value))
				assert.equal(result.ok, value.startsWith(search, pos))
				if (result.ok)
					assert.equal(result.value, value)
				else
					assert.deepEqual(result, failure([{ path: [], cause: { code: 'notStartsWith', payload: { value, prefix: search, position: pos } } }]))
			}
		}
	}
	const step = startsWith('ab', 1)
	assert.deepEqual(step.definition.params, ['ab', 1])
	assert.deepEqual(step.definition.failures, ['notStartsWith'])
	assert.deepEqual(step.run(success('zab')), success('zab'))
})

it('infers literal and optional parameters consistently', () => {
	const b = createBuilder({ startsWith })
	const direct = startsWith('ab', 1).run(success('zab' as const))
	const p = b.input<'zab'>().startsWith('ab', 1)
	type _Direct = Check<Eq<typeof direct, Result<'zab', Issues<Own<Cause<'zab', 'ab', 1>>>>>>
	type _Fluent = Check<Eq<ReturnType<typeof p.execute>, typeof direct>>
	assert.deepEqual(p.execute('zab'), direct)
	assert.deepEqual(createPipeline({ mode: 'sync', steps: [startsWith('ab', 1)] }).execute('zab'), direct)
	const omitted = b.input<string>().startsWith('ab')
	type _Omitted = Check<Eq<ReturnType<typeof omitted.execute>, Result<string, Issues<Own<Cause<string, 'ab', undefined>>>>>>
	const explicit = b.input<string>().startsWith('ab', undefined)
	type _Explicit = Check<Eq<ReturnType<typeof explicit.execute>, ReturnType<typeof omitted.execute>>>
	assert.deepEqual(omitted.execute('x'), failure([{ path: [], cause: { code: 'notStartsWith', payload: { value: 'x', prefix: 'ab', position: undefined } } }]))
	assert.deepEqual(explicit.execute('x'), omitted.execute('x'))
	const params: [string, number?] = ['ab']
	const optional = b.input<string>().startsWith(...params)
	type _Optional = Check<Eq<ReturnType<typeof optional.execute>, Result<string, Issues<Own<Cause<string, string, number | undefined>>>>>>
	assert.equal(optional.execute('ab').ok, true)
	if (false) {
		// @ts-expect-error requires string receiver
		b.input<number>().startsWith('ab')
		// @ts-expect-error requires string search
		startsWith(1)
		// @ts-expect-error requires numeric position
		startsWith('ab', '1')
	}
})
