/* eslint-disable style/newline-per-chained-call -- Type assertions keep each diagnostic on its line. */
import type { ErrorOf, Input, Output, Own, Result } from './index'
import type { Issues } from './validation'
import type { Primitive } from './validation/primitives/shared'
import { expect, it } from 'vitest'
import { createBuilder, createPipeline, failure, success } from './index'
import { array, defined, literal, minLength, nonNull, nonNullish, number, object, oneOf, union } from './validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
type NonUndefined = NonNullable<unknown> | null
type NonNull = NonNullable<unknown> | undefined
interface DefinedFailure { notDefined: { value: undefined } }
interface NullFailure { notNonNull: { value: null } }
interface NullishFailure { notNonNullish: { value: null | undefined } }
interface LiteralFailure<V, E> { notLiteral: { value: V, expected: E } }
interface OneOfFailure<V, E> { notOneOf: { value: V, expectedValues: readonly E[] } }
it('dependent narrowing, direct and fluent', () => {
	const b = createBuilder({ mode: 'sync', methods: { defined, nonNull, nonNullish, literal, oneOf } })
	const d = b.input<string | null | undefined>().defined()
	const n = b.input<string | null | undefined>().nonNull()
	const nn = b.input<string | null | undefined>().nonNullish()
	type _D = Check<Eq<ReturnType<typeof d.execute>, Result<string | null, Issues<Own<DefinedFailure>>>>>
	type _N = Check<Eq<ReturnType<typeof n.execute>, Result<string | undefined, Issues<Own<NullFailure>>>>>
	type _NN = Check<Eq<ReturnType<typeof nn.execute>, Result<string, Issues<Own<NullishFailure>>>>>
	const u = b.input<unknown>().nonNullish()
	const a = b.input<any>().nonNullish()
	type _U = Check<Eq<ReturnType<typeof u.execute>, Result<NonNullable<unknown>, Issues<Own<NullishFailure>>>>>
	type _A = Check<Eq<ReturnType<typeof a.execute>, typeof u.execute extends (x: any) => infer R ? R : never>>
	const eq = b.input<number | string>().literal(2)
	type _E = Check<Eq<ReturnType<typeof eq.execute>, Result<2, Issues<Own<LiteralFailure<number | string, 2>>>>>>
	const eDirect = literal(2).run(success(2 as number | string))
	type _ED = Check<Eq<typeof eDirect, ReturnType<typeof eq.execute>>>
	const o = b.input<string | number>().oneOf('a', true, 2)
	type _O = Check<Eq<ReturnType<typeof o.execute>, Result<'a' | 2, Issues<Own<OneOfFailure<string | number, 'a' | true | 2>>>>>>
	const oDirect = oneOf('a', true, 2).run(success(2 as number | string))
	type _OD = Check<Eq<typeof oDirect, ReturnType<typeof o.execute>>>
	const impossible = b.input<number>().literal('a')
	type _I = Check<Eq<ReturnType<typeof impossible.execute>, Result<never, Issues<Own<LiteralFailure<number, 'a'>>>>>>
	expect(u.execute(0)).toEqual(success(0))
	expect(a.execute(false)).toEqual(success(false))
	expect(d.execute(null)).toEqual(success(null))
	expect(n.execute(undefined)).toEqual(success(undefined))
	expect(nn.execute(undefined)).toEqual(failure([{ path: [], cause: { code: 'notNonNullish', payload: { value: undefined } } }]))
	expect(eq.execute(2)).toEqual(eDirect)
	expect(o.execute(2)).toEqual(oDirect)
	expect(impossible.execute(1).ok).toBe(false)
	const p = createPipeline({ mode: 'sync', steps: [number(), literal(3)] })
	type _P = Check<Eq<Extract<ReturnType<typeof p.execute>, { ok: true }>['value'], 3>>
	expect(p.execute(3)).toEqual(success(3))
	type Brand = number & { readonly brand: unique symbol }
	const branded = b.input<Brand>().literal(2)
	type _B = Check<Eq<Extract<ReturnType<typeof branded.execute>, { ok: true }>['value'], Brand & 2>>
	expect(branded.execute(2 as Brand)).toEqual(success(2))
	const child = array(oneOf('a', 'b'))
	expect(child.run(success(['a', 'b']))).toEqual(success(['a', 'b']))
	const nullable = union([literal(null), literal('a')])
	expect(createPipeline({ mode: 'sync', steps: [nullable, nonNullish()] }).execute('a')).toEqual(success('a'))
	if (false) {
		// @ts-expect-error empty candidates
		oneOf()
		// @ts-expect-error object not accepted
		literal({})
		// @ts-expect-error object not accepted
		oneOf({}, 'a')
	}
})
it('same value comparison and independent candidate snapshot', () => {
	const values = ['a', 'b'] as ['a', 'b']
	const s = oneOf(...values)
	values[0] = 'b' as 'a'
	expect(s.run(success('a'))).toEqual(success('a'))
	expect(s.definition.params).toEqual(['a', 'b'])
	expect(Object.isFrozen(s.definition.params)).toBe(true)
	const r = s.run(success('c'))
	expect(r).toEqual(failure([{ path: [], cause: { code: 'notOneOf', payload: { value: 'c', expectedValues: ['a', 'b'] } } }]))
	if (!r.ok)
		expect(Object.isFrozen(r.error[0].cause.payload.expectedValues)).toBe(true)
	expect(oneOf(NaN, -0).run(success(NaN)).ok).toBe(true)
	expect(oneOf(NaN, -0).run(success(0)).ok).toBe(false)
	expect(oneOf('a', 'b').run(success(undefined)).ok).toBe(false)
})

it('primitive configuration, nullish boundary and Object.is matrix', () => {
	const token = Symbol('x')
	const values = [undefined, null, false, true, '', 'x', 0, -0, NaN, Infinity, -Infinity, 0n, 2n, token, Symbol('x')] as const
	for (const v of values) {
		expect(defined().run(success(v)).ok).toBe(v !== undefined)
		expect(nonNull().run(success(v)).ok).toBe(v !== null)
		expect(nonNullish().run(success(v)).ok).toBe(v !== null && v !== undefined)
		for (const expected of values) {
			expect(literal(expected).run(success(v)).ok).toBe(Object.is(v, expected))
			expect(oneOf(expected, token).run(success(v)).ok).toBe(Object.is(v, expected) || Object.is(v, token))
		}
	}
	expect(() => (oneOf as (...args: unknown[]) => unknown)()).toThrow(TypeError)
	expect(() => oneOf({} as unknown as Primitive)).toThrow(TypeError)
	expect(() => literal({} as unknown as Primitive)).toThrow(TypeError)
	expect(() => (literal as (...args: unknown[]) => unknown)()).toThrow(TypeError)
	expect(literal(undefined).run(success(undefined))).toEqual(success(undefined))
	const v = { x: 1 }
	const r = nonNullish().run(success(v))
	expect(r.ok && r.value).toBe(v)
	const broad = createBuilder({ mode: 'sync', methods: { literal, oneOf, defined, nonNull } })
	const d = broad.input<unknown>().defined()
	const n = broad.input<unknown>().nonNull()
	type _DU = Check<Eq<Extract<ReturnType<typeof d.execute>, { ok: true }>['value'], NonUndefined>>
	type _NU = Check<Eq<Extract<ReturnType<typeof n.execute>, { ok: true }>['value'], NonNull>>
	const e = broad.input<any>().literal('x')
	type _EA = Check<Eq<Extract<ReturnType<typeof e.execute>, { ok: true }>['value'], 'x'>>
	expect(d.execute(null)).toEqual(success(null))
	expect(n.execute(undefined)).toEqual(success(undefined))
	expect(e.execute('x')).toEqual(success('x'))
	const z = broad.input<'x' | 'y'>().literal('x' as string)
	type _Wide = Check<Eq<Extract<ReturnType<typeof z.execute>, { ok: true }>['value'], 'x' | 'y'>>
	expect(z.execute('x')).toEqual(success('x'))
})
it('default-bound introspection', () => {
	const s = literal(3)
	type _I = Check<Eq<Input<typeof s>, unknown>>
	type _O = Check<Eq<Output<typeof s>, 3>>
	type _E = Check<Eq<ErrorOf<typeof s>, Issues<Own<LiteralFailure<unknown, 3>>>>>
	const min = minLength(1)
	type _MI = Check<Eq<Input<typeof min>, { length: number }>>
	type _MO = Check<Eq<Output<typeof min>, { length: number }>>
	expect(min.run(success('a'))).toEqual(success('a'))
	expect(s.run(success(3)).ok).toBe(true)
})

it('mixed dependent, fixed and Pipeline children retain types and ownership', () => {
	const b = createBuilder({ mode: 'sync', methods: { array, object, union, literal, oneOf, nonNullish, number } })
	const a = array(oneOf('a', 'b'))
	type _A = Check<Eq<Output<typeof a>, ('a' | 'b')[]>>
	const s = object({ kind: oneOf('a', 'b'), data: nonNullish(), exact: literal(2), number: b.input().number() })
	type _S = Check<Eq<Output<typeof s>, { kind: 'a' | 'b', data: NonNullable<unknown>, exact: 2, number: number }>>
	const u = union([literal(1), b.input().oneOf('a', 'b')])
	type _U = Check<Eq<Output<typeof u>, 1 | 'a' | 'b'>>
	const child = oneOf('a', 'b')
	const direct = b.input().array(child)
	type _D = Check<Eq<ReturnType<typeof direct.execute>, ReturnType<typeof a.run<never>>>>
	expect(a.run(success(['b']))).toEqual(success(['b']))
	expect(direct.execute(['b'])).toEqual(success(['b']))
	expect(s.run(success({ kind: 'a', data: 0, exact: 2, number: 1 }))).toEqual(success({ kind: 'a', data: 0, exact: 2, number: 1 }))
	expect(u.run(success('a'))).toEqual(success('a'))
	expect(a.run(success(['c']))).toEqual(failure([{ path: [0], cause: { code: 'notOneOf', payload: { value: 'c', expectedValues: ['a', 'b'] } } }]))
	expect(array(child).definition.children[0]!.definition).toBe(child.definition)
	expect(() => array({ ...child })).toThrow(/unowned configured Step/)
	if (false) {
		// @ts-expect-error narrower dependent input cannot accept unknown
		array(minLength(1))
		// @ts-expect-error narrower dependent input cannot accept unknown
		b.input().object({ x: minLength(1) })
	}
})
