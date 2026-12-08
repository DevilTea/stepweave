/* eslint-disable style/newline-per-chained-call -- Negative type contracts keep each diagnostic on its asserted line. */
import type { Bound, Builder, Configured, Context, Dependent, Generic, Mode, Own, Registry, Result } from './index'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, createPipeline, createStepFactory, failure, requires, success } from './index'

it('dependent-test contracts', async () => {
	type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
	type Check<T extends true> = T
	interface MinFailures<T> { tooShort: { value: T, minimum: number } }
	interface Min extends Dependent {
		params: [minimum: number]
		input: { length: number }
		output: this['currentInput']
		failures: MinFailures<this['currentInput']>
	}
	const minPhase = createStepFactory('minLength', { mode: 'sync' })
		.description('Minimum length')
		.interfaces<Min>()
		.failures({ tooShort: { description: 'Too short' } })
	const minimum = minPhase.dependent()
		.implement(({ step }) => minimum => step(({ value, success, fail }) => value.length >= minimum ? success(value) : fail('tooShort', { value, minimum })))
		.done()
	const a = minimum(3)
		.run(success([1, 2] as const))
	type _A = Check<Eq<typeof a, Result<readonly [1, 2], Own<MinFailures<readonly [1, 2]>>>>>
	assert.deepEqual(a, failure({ code: 'tooShort', payload: { value: [1, 2], minimum: 3 } }))
	const b = minimum(1)
		.run(success('a' as const))
	type _B = Check<Eq<typeof b, Result<'a', Own<MinFailures<'a'>>>>>
	assert.deepEqual(b, success('a'))
	const fixed = minimum(1)
		.forInput<readonly [1, 2]>()
	const p = createPipeline({ mode: 'sync', steps: [fixed] })
	type _C = Check<Eq<ReturnType<typeof p.execute>, Result<readonly [1, 2], Own<MinFailures<readonly [1, 2]>>>>>
	assert.deepEqual(p.execute([1, 2]), success([1, 2]))
	const literal = createStepFactory('literal', { mode: 'sync' })
		.description('Literal')
		.interfaces<{ input: unknown, output: 'foo' }>()
		.implement(({ step }) => () => step(({ success }) => success('foo')))
		.done()
	const composed = createPipeline({ mode: 'sync', steps: [literal(), minimum(2)] })
	type _D = Check<Eq<ReturnType<typeof composed.execute>, Result<'foo', Own<MinFailures<'foo'>>>>>
	assert.deepEqual(composed.execute(1), success('foo'))
	const fluent = createBuilder({ mode: 'sync' })
		.input<readonly [1, 2]>()
		.use(minimum(3))
	type _E = Check<Eq<ReturnType<typeof fluent.execute>, Result<readonly [1, 2], Own<MinFailures<readonly [1, 2]>>>>>
	assert.deepEqual(fluent.execute([1, 2]), a)
	function minMethod<I, T extends { length: number }, E, M extends Mode, R extends Registry>(this: Context<I, T, E, M, R>, n: number): Builder<I, T, E | Own<MinFailures<T>>, M, R> {
		return this.use(minimum(n)
			.forInput<T>())
	}
	const minEntry = { mode: 'sync', method: minMethod, ...requires<readonly [{ value: { length: number } }]>() } as const
	const registered = createBuilder({ mode: 'sync', methods: { minLength: minEntry } })
	const f = registered.input<'foo'>()
		.minLength(2)
	type _F = Check<Eq<ReturnType<typeof f.execute>, Result<'foo', Own<MinFailures<'foo'>>>>>
	assert.deepEqual(f.execute('foo'), success('foo'))
	if (false) {
		// @ts-expect-error dependent phase required
		minPhase.implement(() => minimum)
		// @ts-expect-error incompatible direct input
		minimum(2).run(success(12))
		// @ts-expect-error invalid specialization
		minimum(2).forInput<number>()
		// @ts-expect-error incompatible downstream dependent input
		createPipeline({ mode: 'sync', steps: [createStepFactory('n', { mode: 'sync' }).description('n').interfaces<{ input: unknown, output: number }>().implement(({ step }) => () => step(({ success }) => success(1))).done()(), minimum(3)] })
		// @ts-expect-error fluent use incompatible
		createBuilder({ mode: 'sync' }).input<number>().use(minimum(2))
		// @ts-expect-error method unavailable
		registered.input<number>().minLength(1)
		// @ts-expect-error author may not substitute broad output
		minPhase.dependent().implement(({ step }) => n => step(({ success }) => success({ length: n })))
	}
	interface ContainsFailure<T, N> { missing: { value: T, expected: N } }
	interface Contains extends Dependent, Generic<{ Item: unknown }> {
		input: readonly unknown[]
		output: this['currentInput']
		failures: ContainsFailure<this['currentInput'], this['generics']['Item']>
		factory: <const N>(expected: N) => Configured<Bound<Contains, { Item: N }>, 'sync'>
	}
	const contains = createStepFactory('contains', { mode: 'sync' })
		.description('Contains')
		.interfaces<Contains>()
		.failures({ missing: { description: 'Missing' } })
		.dependent()
		.implement(({ step }) => <const N>(expected: N) => step<{ Item: N }>(({ value, success, fail }) => value.includes(expected) ? success(value) : fail('missing', { value, expected })))
		.done()
	const c = contains(2)
		.run(success([1, 2, 3] as const))
	type _G = Check<Eq<typeof c, Result<readonly [1, 2, 3], Own<ContainsFailure<readonly [1, 2, 3], 2>>>>>
	assert.deepEqual(c, success([1, 2, 3]))
	const cp = createBuilder({ mode: 'sync' })
		.input<readonly ['a', 'b']>()
		.use(contains('c'))
	type _H = Check<Eq<ReturnType<typeof cp.execute>, Result<readonly ['a', 'b'], Own<ContainsFailure<readonly ['a', 'b'], 'c'>>>>>
	assert.deepEqual(cp.execute(['a', 'b']), failure({ code: 'missing', payload: { value: ['a', 'b'], expected: 'c' } }))
	const _upstream = createPipeline({ mode: 'sync', steps: [minimum(2)] })
	type _I = Check<Eq<Parameters<typeof _upstream.execute>[0], { length: number }>>
	if (false) {
		// @ts-expect-error dependent failure-channel contract is not integrated in prototype
		createStepFactory('bad', { mode: 'sync', channel: 'failure' }).description('bad').interfaces<Dependent & { error: string, output: string }>()
		// @ts-expect-error case-specific projection is not integrated in prototype
		createStepFactory('bad', { mode: 'sync' }).description('bad').interfaces<{ cases: { a: { input: string, output: string, failureOutput: { kind: 'project', error: string } } } }>()
	}
})
