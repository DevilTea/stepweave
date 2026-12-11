import type { ErrorOf, Output } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { number } from '../../primitives/number/number'
import { unknown } from '../../primitives/unknown/unknown'
import { array } from '../../structures/array/array'
import { refineAsync } from '../refineAsync/refineAsync'
import { refine } from './refine'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
it('refinement: contextual guard, ordinary predicate and exact failure', async () => {
	const v = createBuilder({ refine, refineAsync, array, number, unknown })
	const p = v.input<string | number>()
		.refine(x => typeof x === 'string')
	type _P = Check<Eq<Output<typeof p>, string>>
	type _E = Check<Eq<ErrorOf<typeof p>, Issues<{ readonly code: 'predicateFailed', readonly payload: { value: string | number } }>>>
	assert.deepEqual(p.execute(1), failure([{ path: [], cause: { code: 'predicateFailed', payload: { value: 1 } } }]))
	assert.deepEqual(p.execute('s'), success('s'))
	const q = v.input<1 | 2>()
		.refine(x => x > 0)
	type _Q = Check<Eq<Output<typeof q>, 1 | 2>>
	assert.deepEqual(q.execute(2), success(2))
	const direct = refine((x: unknown): x is number => typeof x === 'number')
	assert.deepEqual(direct.run(success(2)), success(2))
	type _Direct = Check<Eq<Output<typeof direct>, number>>
	const nested = v.array(v.number()
		.refine(n => n > 0))
	assert.deepEqual(nested.execute([1, -1]), failure([{ path: [1], cause: { code: 'predicateFailed', payload: { value: -1 } } }]))
	const a = v.async()
		.input<1 | 2>()
		.refineAsync(async x => x === 1)
	type _A = Check<Eq<Output<typeof a>, 1 | 2>>
	assert.deepEqual(await a.execute(1), success(1))
	assert.deepEqual(await a.execute(2), failure([{ path: [], cause: { code: 'predicateFailed', payload: { value: 2 } } }]))
	const error = new Error('callback')
	assert.throws(() => v.input<number>()
		.refine(() => { throw error })
		.execute(1), e => e === error)
	await assert.rejects(v.async()
		.input<number>()
		.refineAsync(async () => { throw error })
		.execute(1), e => e === error)
	assert.throws(() => v.input<number>()
		.refine((() => Promise.resolve(true)) as unknown as () => boolean)
		.execute(1), TypeError)
	if (false) {
		v.input<number>()
		// @ts-expect-error explicit async required
			.refineAsync(async n => n > 0)
		v.input<number>()
		// @ts-expect-error sync requires boolean
			.refine(async n => n > 0)
		v.input<number>()
		// @ts-expect-error requires boolean
			.refine(n => String(n))
		// @ts-expect-error not compatible with a sync collection child
		v.array(v.async()
			.refineAsync(async () => true))
	}
})

it('preserves identity and configured callback, rejects malformed configuration', () => {
	const value = { id: 1 }
	const predicate = (v: typeof value) => v.id > 0
	const step = refine(predicate)
	const result = step.run(success(value))
	assert.ok(result.ok && result.value === value)
	assert.equal(step.definition.params[0], predicate)
	assert.deepEqual(step.definition.failures, ['predicateFailed'])
	assert.throws(() => refine(null as unknown as typeof predicate), TypeError)
	assert.throws(() => refine((() => 1) as unknown as typeof predicate)
		.run(success(value)), TypeError)
})
