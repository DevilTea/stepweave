import type { Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import fc from 'fast-check'
import { it } from 'vitest'
import { createBuilder, createPipeline, failure, success } from '../../../index'
import { bigint, number, object } from '../../../validation'
import { multipleOf } from './multipleOf'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
interface Cause<V, N> { readonly code: 'notMultipleOf', readonly payload: { value: V, divisor: N } }

it('validates exact canonical decimal divisibility without tolerance', () => {
	const pairs: [number, number, boolean][] = [
		[0.3, 0.1, true],
		[0.1 + 0.2, 0.1, false],
		[-0.3, -0.1, true],
		[1, 0.1, true],
		[1, 0.3, false],
		[1e-16, 1e-15, false],
		[1e-18, 1e-10, false],
		[1e16, 3, false],
		[1e15 + 0.25, 1, false],
		[Number.MIN_VALUE, 1, false],
		[Number.MIN_VALUE, Number.MAX_VALUE, false],
		[Number.MAX_VALUE, 0.1, true],
		[1, Number.MIN_VALUE, true],
		[3e-323, 1e-323, true],
		[5e-324, 1e-323, false],
		[1000000000000000100, 100, true],
		[1000000000000000100, 128, false],
		[12, 3, true],
		[13, 3, false],
		[-12, -3, true],
		[NaN, 1, false],
		[Infinity, 1, false],
		[-Infinity, 1, false],
		[0, 3, true],
		[-0, -0.1, true],
	]
	for (const [value, divisor, expected] of pairs) {
		const result = multipleOf(divisor)
			.run(success(value))
		if (expected)
			assert.ok(result.ok && Object.is(result.value, value), `${value} / ${divisor}`)
		else
			assert.deepEqual(result, failure([{ path: [], cause: { code: 'notMultipleOf', payload: { value, divisor } } }]))
	}
})

it('checks bigint exactly and retains configured Definition metadata', () => {
	const divisor = -(10n ** 100n + 17n)
	const step = multipleOf(divisor)
	for (const value of [0n, divisor, -divisor, divisor * 12345678901234567890n])
		assert.deepEqual(step.run(success(value)), success(value))
	const value = divisor * 4n + 1n
	assert.deepEqual(step.run(success(value)), failure([{ path: [], cause: { code: 'notMultipleOf', payload: { value, divisor } } }]))
	assert.equal(step.definition.operation, 'multipleOf')
	assert.equal(step.definition.mode, 'sync')
	assert.equal(step.definition.channel, 'success')
	assert.equal(step.definition.failureInventory, 'declared')
	assert.deepEqual(step.definition.params, [divisor])
	assert.deepEqual(step.definition.failures, ['notMultipleOf'])
	assert.deepEqual(step.definition.children, [])
	assert.deepEqual(multipleOf(-0.1).definition.params, [-0.1])
})

it('rejects invalid divisors during configuration, and requires same-kind operands', () => {
	for (const divisor of [0, -0, NaN, Infinity, -Infinity])
		assert.throws(() => multipleOf(divisor), TypeError)
	assert.throws(() => multipleOf(0n), TypeError)
	// JavaScript callers can bypass the type system; neither branch coerces a mismatched input.
	const numberResult = Reflect.apply(multipleOf(2).run, undefined, [success(4n)])
	const bigintResult = Reflect.apply(multipleOf(2n).run, undefined, [success(4)])
	assert.deepEqual(numberResult, failure([{ path: [], cause: { code: 'notMultipleOf', payload: { value: 4n, divisor: 2 } } }]))
	assert.deepEqual(bigintResult, failure([{ path: [], cause: { code: 'notMultipleOf', payload: { value: 4, divisor: 2n } } }]))
})

it('preserves literal, brand, same-kind union, fluent and tuple contracts', () => {
	const direct = multipleOf(3)
		.run(success(6 as const))
	const big = multipleOf(3n)
		.run(success(4n as const))
	const fluent = createBuilder({ mode: 'sync', methods: { multipleOf } })
	const f = fluent.input<6>()
		.multipleOf(3)
	const b = fluent.input<4n>()
		.multipleOf(3n)
	const union = fluent.input<2 | 4>()
		.multipleOf(3)
	const branded = 6 as number & { readonly brand: unique symbol }
	const sameKind = multipleOf(3 as 3 | 5)
		.run(success(branded))
	type _Direct = Check<Eq<typeof direct, Result<6, Issues<Cause<6, 3>>>>>
	type _Big = Check<Eq<typeof big, Result<4n, Issues<Cause<4n, 3n>>>>>
	type _Fluent = Check<Eq<ReturnType<typeof f.execute>, typeof direct>>
	type _FluentBig = Check<Eq<ReturnType<typeof b.execute>, typeof big>>
	type _Union = Check<Eq<ReturnType<typeof union.execute>, Result<2 | 4, Issues<Cause<2 | 4, 3>>>>>
	type _Brand = Check<Eq<typeof sameKind, Result<typeof branded, Issues<Cause<typeof branded, 3 | 5>>>>>
	assert.deepEqual(f.execute(6), direct)
	assert.deepEqual(b.execute(4n), big)
	assert.deepEqual(union.execute(2), failure([{ path: [], cause: { code: 'notMultipleOf', payload: { value: 2, divisor: 3 } } }]))
	assert.deepEqual(sameKind, success(branded))
	if (false) {
		const ambiguous = 3 as number | bigint
		const tuple = [3] as [number] | [bigint]
		// @ts-expect-error ambiguous operand
		multipleOf(ambiguous)
		// @ts-expect-error ambiguous spread
		multipleOf(...tuple)
		const bigStep = multipleOf(3n)
		// @ts-expect-error incompatible direct input
		bigStep.run(success(2))
		// @ts-expect-error incompatible fluent input
		f.multipleOf(3n)
		// @ts-expect-error incompatible fluent use
		f.use(bigStep)
		// @ts-expect-error incompatible pipeline
		createPipeline({ mode: 'sync', steps: [bigint(), multipleOf(3)] })
		const mixed = fluent.input<number | bigint>()
		// @ts-expect-error mixed-kind input
		mixed.multipleOf(3)
		const unchecked = fluent.input()
		// @ts-expect-error unknown input
		unchecked.multipleOf(3)
	}
})

it('composes boundaries, nested issue paths, prior failures, and async builders', async () => {
	const pipeline = createPipeline({ mode: 'sync', steps: [number(), multipleOf(0.1)] })
	assert.deepEqual(pipeline.execute(0.3), success(0.3))
	const prior = failure([{ path: [], cause: { code: 'notNumber', payload: { value: '0.3' } } }])
	assert.deepEqual(pipeline.execute('0.3'), prior)
	assert.strictEqual(multipleOf(0.1)
		.run(prior), prior)
	const nested = object({ price: pipeline.asStep() })
	assert.deepEqual(nested.run(success({ price: 0.31 })), failure([{ path: ['price'], cause: { code: 'notMultipleOf', payload: { value: 0.31, divisor: 0.1 } } }]))
	const asyncBuilder = createBuilder({ mode: 'async', methods: { multipleOf } })
		.input<6>()
		.multipleOf(3)
	type _Async = Check<Eq<ReturnType<typeof asyncBuilder.execute>, Promise<Result<6, Issues<Cause<6, 3>>>>>>
	assert.deepEqual(await asyncBuilder.execute(6), success(6))
})

// Independently scale both canonical decimal strings to integers in units of
// 10^-324; the implementation instead aligns exponent differences.
function oracleInteger(value: number): bigint {
	const [, whole, fraction = '', exponent = '0'] = /^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/.exec(String(Math.abs(value)))!
	return BigInt(whole + fraction + '0'.repeat(324 + Number(exponent) - fraction.length))
}
function oracle(value: number, divisor: number): boolean {
	return Number.isFinite(value) && oracleInteger(value) % oracleInteger(divisor) === 0n
}
it('matches an independent fixed-scale oracle over seeded number pairs', () => {
	const finiteNonzero = fc.double({ noNaN: true, noDefaultInfinity: true })
		.filter(x => x !== 0)
	const check = (value: number, divisor: number) => {
		assert.equal(multipleOf(divisor)
			.run(success(value)).ok, oracle(value, divisor))
	}
	fc.assert(fc.property(fc.double(), finiteNonzero, check), { seed: 20261208, numRuns: 1000 })
	fc.assert(fc.property(fc.integer({ min: 1, max: 10000 }), fc.integer({ min: 1, max: 10000 }), fc.integer({ min: -324, max: 308 }), (n, k, e) => {
		const divisor = Number(`${n}e${e}`)
		const value = Number(`${n * k}e${e}`)
		if (Number.isFinite(divisor) && divisor !== 0 && Number.isFinite(value)) {
			check(value, divisor)
			check(-value, -divisor)
			check(value + Math.abs(value) * Number.EPSILON, divisor)
		}
	}), { seed: 20261209, numRuns: 1000 })
	fc.assert(fc.property(fc.bigInt(), fc.bigInt()
		.filter(x => x !== 0n), (value, divisor) => {
		const step = multipleOf(divisor)
		assert.equal(step.run(success(value)).ok, value % divisor === 0n)
		assert.deepEqual(step.run(success(value * divisor)), success(value * divisor))
	}), { seed: 20261210, numRuns: 200 })
})
