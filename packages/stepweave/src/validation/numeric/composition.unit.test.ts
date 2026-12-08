import type { Result } from '../../index'
import type { Issues } from '../../validation'
import assert from 'node:assert/strict'
import fc from 'fast-check'
import { it } from 'vitest'
import { createBuilder, createPipeline, failure, success } from '../../index'
import { atLeast, atMost, bigint, finite, greaterThan, integer, lessThan, number, object, safeInteger } from '../../validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T

it('composes numeric refinements with typed validation boundaries', async () => {
	const v = createBuilder({ mode: 'sync', methods: { number, bigint, finite, integer, atLeast, lessThan } })
	const age = v.input()
		.number()
		.finite()
		.integer()
		.atLeast(0)
		.lessThan(100)
	assert.deepEqual(age.execute(30), success(30))
	assert.deepEqual(age.execute('30'), failure([{ path: [], cause: { code: 'notNumber', payload: { value: '30' } } }]))
	assert.deepEqual(age.execute(Infinity), failure([{ path: [], cause: { code: 'notFinite', payload: { value: Infinity } } }]))
	assert.deepEqual(age.execute(30.5), failure([{ path: [], cause: { code: 'notInteger', payload: { value: 30.5 } } }]))
	assert.deepEqual(age.execute(-1), failure([{ path: [], cause: { code: 'notAtLeast', payload: { value: -1, minimum: 0 } } }]))
	assert.deepEqual(age.execute(100), failure([{ path: [], cause: { code: 'notLessThan', payload: { value: 100, maximum: 100 } } }]))
	const shape = object({ age: age.asStep() })
	assert.deepEqual(shape.run(success({ age: 100 })), failure([{ path: ['age'], cause: { code: 'notLessThan', payload: { value: 100, maximum: 100 } } }]))
	const amount = createPipeline({ mode: 'sync', steps: [bigint(), atLeast(0n), atMost(100n)] })
	assert.deepEqual(amount.execute(100n), success(100n))
	assert.deepEqual(amount.execute(101n), failure([{ path: [], cause: { code: 'notAtMost', payload: { value: 101n, maximum: 100n } } }]))
	const asyncBuilder = createBuilder({ mode: 'async', methods: { atLeast } })
		.input<2>()
		.atLeast(3)
	type _Async = Check<Eq<ReturnType<typeof asyncBuilder.execute>, Promise<Result<2, Issues<{ readonly code: 'notAtLeast', readonly payload: { value: 2, minimum: 3 } }>>>>>
	assert.deepEqual(await asyncBuilder.execute(2), failure([{ path: [], cause: { code: 'notAtLeast', payload: { value: 2, minimum: 3 } } }]))
	if (false) {
		const _ambiguous = 3 as number | bigint
		const _mixed = v.input<number | bigint>()
		// @ts-expect-error undefined numeric family
		_mixed.atLeast(3)
		const _numbers = v.input<number>()
		// @ts-expect-error ambiguous bound
		_numbers.atLeast(_ambiguous)
	}
})

it('numeric refinement relationships hold across generated number and bigint pairs', () => {
	fc.assert(fc.property(fc.double(), fc.double(), (value, bound) => {
		const lo = atLeast(bound)
			.run(success(value)).ok
		const hi = atMost(bound)
			.run(success(value)).ok
		const gt = greaterThan(bound)
			.run(success(value)).ok
		const lt = lessThan(bound)
			.run(success(value)).ok
		if (Number.isNaN(value) || Number.isNaN(bound)) {
			assert.ok(!lo && !hi && !gt && !lt)
		}
		else {
			assert.equal(lo, !lt)
			assert.equal(hi, !gt)
			assert.equal(lo && hi, value === bound)
		}
		if (safeInteger()
			.run(success(value)).ok) {
			assert.ok(integer()
				.run(success(value)).ok && finite()
				.run(success(value)).ok)
		}
	}), { seed: 20261208, numRuns: 200 })
	fc.assert(fc.property(fc.bigInt(), fc.bigInt(), (value, bound) => {
		const lo = atLeast(bound)
			.run(success(value)).ok
		const hi = atMost(bound)
			.run(success(value)).ok
		assert.equal(lo, !lessThan(bound)
			.run(success(value)).ok)
		assert.equal(hi, !greaterThan(bound)
			.run(success(value)).ok)
		assert.equal(lo && hi, value === bound)
	}), { seed: 20261208, numRuns: 200 })
})
