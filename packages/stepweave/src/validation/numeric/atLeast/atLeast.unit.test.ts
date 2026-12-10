import type { Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { createPipeline } from '../../../internal/pipeline'
import { bigint, number } from '../../../validation'
import { atLeast } from './atLeast'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
interface Cause<V, N> { readonly code: 'notAtLeast', readonly payload: { value: V, minimum: N } }

it('validates number boundary and preserves exact identity', () => {
	const step = atLeast(3)
	for (const value of [3, 4, Infinity]) {
		const result = step.run(success(value))
		assert.ok(result.ok && Object.is(result.value, value))
	}
	for (const value of [2, -Infinity, NaN]) {
		const result = step.run(success(value))
		assert.deepEqual(result, failure([{ path: [], cause: { code: 'notAtLeast', payload: { value, minimum: 3 } } }]))
		assert.ok(!result.ok && Object.is(result.error[0].cause.payload.value, value))
	}
	assert.deepEqual(atLeast(NaN)
		.run(success(4)), failure([{ path: [], cause: { code: 'notAtLeast', payload: { value: 4, minimum: NaN } } }]))
	const zero = atLeast(0)
		.run(success(-0))
	assert.ok(zero.ok && Object.is(zero.value, -0))
	const infinity = atLeast(Infinity)
		.run(success(Infinity))
	assert.deepEqual(infinity, success(Infinity))
})

it('validates bigint exactly with matching bound and payload', () => {
	const step = atLeast(3n)
	for (const value of [3n, 4n, 10n ** 40n]) assert.deepEqual(step.run(success(value)), success(value))
	for (const value of [2n, -1n]) assert.deepEqual(step.run(success(value)), failure([{ path: [], cause: { code: 'notAtLeast', payload: { value, minimum: 3n } } }]))
	assert.equal(step.definition.operation, 'atLeast')
	assert.equal(step.definition.mode, 'sync')
	assert.deepEqual(step.definition.params, [3n])
	assert.deepEqual(step.definition.failures, ['notAtLeast'])
})

it('preserves contextual input and precise configured bound types', () => {
	const direct = atLeast(3)
		.run(success(2 as const))
	const big = atLeast(3n)
		.run(success(4n as const))
	const fluent = createBuilder({ atLeast })
	const f = fluent.input<2>()
		.atLeast(3)
	const b = fluent.input<4n>()
		.atLeast(3n)
	const union = fluent.input<2 | 4>()
		.atLeast(3)
	const pipeline = createPipeline({ mode: 'sync', steps: [number(), atLeast(3)] })
	const _branded = 4 as number & { readonly brand: unique symbol }
	const _sameKind = atLeast(3 as 3 | 5)
		.run(success(_branded))
	type _Direct = Check<Eq<typeof direct, Result<2, Issues<Cause<2, 3>>>>>
	type _Big = Check<Eq<typeof big, Result<4n, Issues<Cause<4n, 3n>>>>>
	type _Fluent = Check<Eq<ReturnType<typeof f.execute>, typeof direct>>
	type _FluentBig = Check<Eq<ReturnType<typeof b.execute>, typeof big>>
	type _Union = Check<Eq<ReturnType<typeof union.execute>, Result<2 | 4, Issues<Cause<2 | 4, 3>>>>>
	type _Brand = Check<Eq<typeof _sameKind, Result<typeof _branded, Issues<Cause<typeof _branded, 3 | 5>>>>>
	assert.deepEqual(f.execute(2), direct)
	assert.deepEqual(b.execute(4n), big)
	assert.deepEqual(union.execute(2), direct)
	assert.deepEqual(pipeline.execute('3'), failure([{ path: [], cause: { code: 'notNumber', payload: { value: '3' } } }]))
	if (false) {
		const _ambiguous = 3 as number | bigint
		const _tuple = [3] as [number] | [bigint]
		// @ts-expect-error ambiguous operand
		atLeast(_ambiguous)
		// @ts-expect-error ambiguous spread
		atLeast(..._tuple)
		const _bigStep = atLeast(3n)
		// @ts-expect-error incompatible direct input
		_bigStep.run(success(2))
		// @ts-expect-error incompatible fluent input
		f.atLeast(3n)
		// @ts-expect-error incompatible fluent use
		f.use(atLeast(3n))
		// @ts-expect-error incompatible pipeline
		createPipeline({ mode: 'sync', steps: [bigint(), atLeast(3)] })
	}
})
