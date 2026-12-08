/* eslint-disable style/newline-per-chained-call -- Keep negative type contracts on the asserted line. */
import type { Dependent, ErrorOf, Output, Own, Result } from './index'
import type { ArgumentsDependent } from './internal/core'
import type { Issues } from './validation'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, createStepFactory, success } from './index'
import { array, literal, minLength, object, string, union } from './validation'

it('inferred fixed and argument-dependent factory registration', () => {
	type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
	type Check<T extends true> = T
	type Primitive = string | number | boolean | bigint | symbol | null | undefined
	interface Invalid<L> { invalid: { expected: L } }
	interface LiteralContract extends ArgumentsDependent { params: [expected: Primitive], input: unknown, output: this['args'][0], failures: Invalid<this['args'][0]> }
	const lit = createStepFactory('literal', { mode: 'sync' })
		.description('literal')
		.interfaces<LiteralContract>()
		.failures({ invalid: { description: 'literal' } })
		.implement(({ step }) => <const A extends LiteralContract['params']>(...args: A) => step<A>(({ value, success, fail }) => Object.is(value, args[0]) ? success(args[0]) : fail('invalid', { expected: args[0] })))
		.done()
	const _x = lit('foo')
	type _Literal = Check<Eq<Output<typeof _x>, 'foo'>>
	type _Fail = Check<Eq<ErrorOf<typeof _x>, Own<Invalid<'foo'>>>>
	const p = createBuilder({ mode: 'sync', methods: { lit, minLength } })
		.input()
		.lit('foo')
		.minLength(2)
	type _P = Check<Eq<ReturnType<typeof p.execute>, Result<'foo', Own<Invalid<'foo'>> | Issues<Own<{ notMinLength: { value: 'foo', minimum: 2, length: number } }>>>>>
	assert.deepEqual(p.execute('foo'), success('foo'))
	const built = createBuilder({ mode: 'sync', methods: { literal, minLength } })
	const literalP = built.input()
		.literal('hi')
		.minLength(1)
	type _LiteralDomain = Check<Eq<ReturnType<typeof literalP.execute>, Result<'hi', Issues<Own<{ notLiteral: { value: unknown, expected: 'hi' } }>> | Issues<Own<{ notMinLength: { value: 'hi', minimum: 1, length: number } }>>>>>
	assert.deepEqual(literalP.execute('hi'), success('hi'))
	if (false) {
		// @ts-expect-error not a literal
		built.input().literal({ bad: true })
		// @ts-expect-error no params
		built.input().literal()
	}
	const arrBuilder = createBuilder({ mode: 'sync', methods: { array, minLength } })
	const arr = arrBuilder.input()
		.array(string(), 'collect-all')
		.minLength(1)
	type _Arr = Check<Eq<ReturnType<typeof arr.execute>, Result<string[], Issues<Own<{ notArray: { value: unknown } }> | Own<{ notText: { value: unknown } }>> | Issues<Own<{ notMinLength: { value: string[], minimum: 1, length: number } }>>>>>
	assert.deepEqual(arr.execute(['a']), success(['a']))
	const complex = createBuilder({ mode: 'sync', methods: { literal, array, object, union, minLength } })
	const o = complex.input()
		.object({ name: string(), role: literal('admin') })
	const _expectedObject = object({ name: string(), role: literal('admin') })
	type _Obj = Check<Eq<ReturnType<typeof o.execute>, Result<{ name: string, role: 'admin' }, ErrorOf<typeof _expectedObject>>>>
	assert.deepEqual(o.execute({ name: 'hello', role: 'admin' }), success({ name: 'hello', role: 'admin' }))
	const u = complex.input()
		.union([literal('a'), literal('b')])
		.minLength(1)
	type _Union = Check<Eq<ReturnType<typeof u.execute>, Result<'a' | 'b', Issues<Own<{ notLiteral: { value: unknown, expected: 'a' } }> | Own<{ notLiteral: { value: unknown, expected: 'b' } }>> | Issues<Own<{ notMinLength: { value: 'a' | 'b', minimum: 1, length: number } }>>>>>
	assert.deepEqual(u.execute('b'), success('b'))
	interface Missing<T, X> { missing: { value: T, expected: X } }
	interface Contains extends Dependent, ArgumentsDependent { params: [expected: unknown], input: readonly unknown[], output: this['currentInput'], failures: Missing<this['currentInput'], this['args'][0]> }
	const contains = createStepFactory('contains', { mode: 'sync' })
		.description('contains')
		.interfaces<Contains>()
		.failures({ missing: { description: 'missing' } })
		.dependent()
		.implement(({ step }) => <const A extends Contains['params']>(...args: A) => step<A>(({ value, success, fail }) => value.includes(args[0]) ? success(value) : fail('missing', { value, expected: args[0] })))
		.done()
	const containBuilder = createBuilder({ mode: 'sync', methods: { contains, minLength } })
	const contain = containBuilder.input<readonly ['x', 'y']>()
		.contains('z')
		.minLength(1)
	type _Contains = Check<Eq<ReturnType<typeof contain.execute>, Result<readonly ['x', 'y'], Own<Missing<readonly ['x', 'y'], 'z'>> | Issues<Own<{ notMinLength: { value: readonly ['x', 'y'], minimum: 1, length: number } }>>>>>
	assert.equal(contain.execute(['x', 'y']).ok, false)
	if (false) {
		// @ts-expect-error invalid input
		containBuilder.input<string>().contains('z')
		// @ts-expect-error wrong type of child
		complex.input().array('bad')
		// @ts-expect-error empty union not allowed
		complex.input().union([])
		// @ts-expect-error wrong object shape
		complex.input().object({ bad: 3 })
		// @ts-expect-error invalid chained state
		complex.input().literal(2).minLength(1)
	}
})

it('configures only on fluent invocation and rejects unbranded factories', () => {
	let configured = 0
	let executed = 0
	const add = createStepFactory('add', { mode: 'sync' })
		.description('Add an amount')
		.interfaces<{ input: number, output: number, params: [amount: number] }>()
		.implement(({ step }) => (amount) => {
			configured++
			return step(({ value, success }) => {
				executed++
				return success(value + amount)
			})
		})
		.done()
	const base = createBuilder({ mode: 'sync', methods: { add } })
	assert.equal(configured, 0)
	const initial = base.input<number>()
	assert.equal(configured, 0)
	assert.equal(executed, 0)
	const p = initial.add(3)
	assert.equal(configured, 1)
	assert.equal(executed, 0)
	assert.deepEqual(p.execute(2), success(5))
	assert.deepEqual(p.execute(4), success(7))
	assert.equal(configured, 1)
	assert.equal(executed, 2)
	assert.equal(initial.definition.steps.length, 0)
	const wrapped = ((amount: number) => add(amount)) as typeof add
	assert.throws(() => createBuilder({ mode: 'sync', methods: { add: wrapped } }), /unbranded factory/)
})
