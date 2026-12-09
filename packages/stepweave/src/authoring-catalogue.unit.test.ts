/* eslint-disable style/newline-per-chained-call -- Keep negative type contracts on the asserted line. */
import type { Bound, Configured, FluentOverride, Generic, Next, Own, Result, Step } from './index'
import type { Issues } from './validation'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, createStepFactory, failure, success } from './index'
import { trim } from './steps'
import { array, literal, minLength, object, string, union } from './validation'

it('contract-first factory catalogue', async () => {
	type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
	type Check<T extends true> = T
	// Fixed configuration + explicit failure contract (domain-independent).
	interface DivideContract { params: [divisor: number], input: number, output: number, failures: { zeroDivisor: void } }
	const divideBy = createStepFactory('divideBy', { mode: 'sync' })
		.description('Divide by a nonzero divisor')
		.interfaces<DivideContract>()
		.failures({ zeroDivisor: { description: 'Divisor is zero' } })
		.implement(({ step }) => divisor => step(({ value, success, fail }) => divisor === 0 ? fail('zeroDivisor') : success(value / divisor)))
		.done()
	// Recovery consumes the incoming failure; previous success is unchanged.
	interface FallbackContract { params: [fallback: number], error: Own<DivideContract['failures']>, output: number }
	const fallback = createStepFactory('fallback', { mode: 'sync', channel: 'failure' })
		.description('Recover division failure')
		.interfaces<FallbackContract>()
		.implement(({ step }) => fallback => step(({ success }) => success(fallback)))
		.done()
	// Result channel sees either branch; incoming failure is consumed by default.
	interface ReportContract { input: number, error: Own<DivideContract['failures']>, output: string }
	const report = createStepFactory('report', { mode: 'sync', channel: 'result' })
		.description('Report the division result')
		.interfaces<ReportContract>()
		.implement(({ step }) => () => step(({ result, success }) => success(result.ok ? String(result.value) : result.error.code)))
		.done()
	// Generic composite uses core forwarding, not domain error projection.
	// eslint-disable-next-line ts/consistent-type-definitions -- Record-compatible closed property map.
	type PairKids<A, B, E, F> = { left: Step<unknown, A, E>, right: Step<unknown, B, F> }
	interface AndContract extends Generic<{ A: unknown, B: unknown, E: unknown, F: unknown }> { input: unknown, output: [this['generics']['A'], this['generics']['B']], children: PairKids<this['generics']['A'], this['generics']['B'], this['generics']['E'], this['generics']['F']>, failureOutput: { kind: 'forward' }, factory: <A, B, E, F>(left: Step<unknown, A, E>, right: Step<unknown, B, F>) => Configured<Bound<AndContract, { A: A, B: B, E: E, F: F }>, 'sync'> }
	interface AndFluent extends FluentOverride { method: <A, B, E, F>(left: Step<unknown, A, E>, right: Step<unknown, B, F>) => Next<this, [A, B], E | F> }
	const and = createStepFactory('and', { mode: 'sync' })
		.description('Both child Steps must succeed')
		.interfaces<AndContract>()
		.failureOutput('forward')
		.implement(({ step }) => <A, B, E, F>(left: Step<unknown, A, E>, right: Step<unknown, B, F>) => step<{ A: A, B: B, E: E, F: F }>({ children: { left, right }, execute: ({ value, success, children }) => {
			const l = children.left(value)
			if (!l.ok)
				return l
			const r = children.right(value)
			if (!r.ok)
				return r
			return success([l.value, r.value])
		} }))
		.fluent<AndFluent>()
		.done()
	// Async mode with deterministic injected dependency (no network).
	interface LookupContract { params: [lookup: (id: string) => Promise<string | undefined>], input: string, output: string, failures: { notFound: { id: string } } }
	const lookupName = createStepFactory('lookupName', { mode: 'async' })
		.description('Look up a name')
		.interfaces<LookupContract>()
		.failures({ notFound: { description: 'No matching ID' } })
		.implement(({ step }) => lookup => step(async ({ value, success, fail }) => {
			const name = await lookup(value)
			return name === undefined ? fail('notFound', { id: value }) : success(name)
		}))
		.done()
	const sync = createBuilder({ mode: 'sync', methods: { trim, divideBy, fallback, report, string, literal, minLength, array, object, union, and, lookupName } })
	const p = sync.input<number>()
		.divideBy(0)
		.fallback(42)
	type _Recover = Check<Equal<ReturnType<typeof p.execute>, Result<number, never>>>
	assert.deepEqual(p.execute(10), success(42))
	assert.deepEqual(sync.input<number>()
		.divideBy(2)
		.fallback(42)
		.execute(10), success(5))
	const q = sync.input<number>()
		.divideBy(0)
		.report()
	type _Report = Check<Equal<ReturnType<typeof q.execute>, Result<string, never>>>
	assert.deepEqual(q.execute(10), success('zeroDivisor'))
	assert.deepEqual(sync.input<number>()
		.divideBy(2)
		.report()
		.execute(10), success('5'))
	assert.deepEqual(divideBy(0).definition.failures, ['zeroDivisor'])
	assert.deepEqual(divideBy(0)
		.run(success(10)), failure({ code: 'zeroDivisor' }))
	const composite = sync.input()
		.and(string(), literal('hi').forInput<unknown>())
	type _And = Check<Equal<ReturnType<typeof composite.execute>, Result<[string, 'hi'], Issues<Own<{ notText: { value: unknown } }>> | Issues<Own<{ notLiteral: { value: unknown, expected: 'hi' } }>>>>>
	assert.deepEqual(composite.execute('hi'), success(['hi', 'hi']))
	const shape = sync.input()
		.object({ name: string(), tags: array(union([literal('a'), literal('b')]), 'collect-all') })
	type _Shape = Check<Equal<Extract<ReturnType<typeof shape.execute>, { ok: true }>['value'], { name: string, tags: ('a' | 'b')[] }>>
	assert.deepEqual(shape.execute({ name: 'A', tags: ['a', 'b'] }), success({ name: 'A', tags: ['a', 'b'] }))
	const invalid = shape.execute({ name: 'A', tags: ['a', 'bad'] })
	assert.equal(invalid.ok, false)
	if (!invalid.ok)
		assert.deepEqual(invalid.error.map(i => i.path), [['tags', 1], ['tags', 1]])
	const fetchName = async (id: string) => id === 'x' ? 'Alice' : undefined
	const ap = createBuilder({ mode: 'async', methods: { trim, lookupName, minLength } })
		.input<string>()
		.trim()
		.lookupName(fetchName)
		.minLength(1)
	type _Async = Check<Equal<ReturnType<typeof ap.execute>, Promise<Result<string, Own<LookupContract['failures']> | Issues<Own<{ notMinLength: { value: string, minimum: 1, length: number } }>>>>>>
	assert.deepEqual(await ap.execute(' x '), success('Alice'))
	assert.deepEqual(await ap.execute('z'), failure({ code: 'notFound', payload: { id: 'z' } }))
	if (false) {
		// @ts-expect-error incompatible value
		sync.input<string>().divideBy(2)
		// @ts-expect-error wrong parameters
		sync.input<number>().divideBy('2')
		// @ts-expect-error async cannot be used in sync pipeline
		sync.input<string>().lookupName(fetchName)
		// @ts-expect-error wrong failure type
		sync.input().string().fallback(42)
		// @ts-expect-error wrong failure type
		sync.input().string().report()
		// @ts-expect-error contract rejects missing failure docs
		createStepFactory('bad', { mode: 'sync' }).description('bad').interfaces<DivideContract>().implement(() => () => {})
		// @ts-expect-error contract rejects wrong failure code
		createStepFactory('bad', { mode: 'sync' }).description('bad').interfaces<DivideContract>().failures({ zeroDivisor: { description: 'Zero' } }).implement(({ step }) => () => step(({ fail }) => fail('wrongCode')))
	}
})
