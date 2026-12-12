/* eslint-disable style/newline-per-chained-call -- Negative and comparison type contracts keep their expressions on one line. */
import type { ErrorOf, Output, Own, Result } from './index'
import type { Issues } from './validation'
import { expect, it } from 'vitest'
import { createBuilder, failure, success } from './index'
import { getOperationIdentity } from './internal/core'
import { createPipeline } from './internal/pipeline'
import { trim } from './steps'
import { array, literal, minLength, number, object, string, union } from './validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
type NotArray = Own<{ notArray: { value: unknown } }>
const v = createBuilder({ array, object, union, string, trim, minLength, number, literal })

it('direct and fluent array accept either builder or ordinary Pipeline', () => {
	const item = v.input().string().trim().minLength(3)
	const ordinary = createPipeline({ mode: 'sync', steps: [string(), trim(), minLength(3)] })
	const fixed = array(item.asStep(), 'collect-all')
	const direct = array(item, 'collect-all')
	const p = v.input().array(item, 'collect-all')
	type _D = Check<Eq<typeof direct, typeof fixed>>
	type _F = Check<Eq<ReturnType<typeof p.execute>, Result<Output<typeof fixed>, ErrorOf<typeof fixed>>>>
	const plain = array(ordinary, 'collect-all')
	type _P = Check<Eq<typeof plain, typeof fixed>>
	const raw = [' abc ', 4, ' x ']
	expect(direct.run(success(raw))).toEqual(fixed.run(success(raw)))
	expect(p.execute(raw)).toEqual(fixed.run(success(raw)))
	expect(plain.run(success(raw))).toEqual(fixed.run(success(raw)))
	expect(p.execute([' abc '])).toEqual(success(['abc']))
	expect(p.execute(raw)).toEqual(failure([
		{ path: [1], cause: { code: 'notText', payload: { value: 4 } } },
		{ path: [2], cause: { code: 'notMinLength', payload: { value: 'x', minimum: 3, length: 1 } } },
	]))
	const nested = direct.definition.children[0]!.definition
	const explicit = fixed.definition.children[0]!.definition
	expect(nested).toEqual(explicit)
	expect('children' in nested && nested.children[0]?.definition).toBe(item.definition)
	if ('operation' in nested && 'operation' in explicit)
		expect(getOperationIdentity(nested)).toBe(getOperationIdentity(explicit))
	expect(direct.definition.params[0]).toBe(item)
	expect(fixed.definition.params[0]).not.toBe(item)
})

it('mixed child forms preserve object output and branch error provenance', () => {
	const item = v.input().string().minLength(3)
	const a = object({ id: number(), name: item, tags: v.input().array(item) }, 'collect-all')
	const b = object({ id: number(), name: item.asStep(), tags: v.input().array(item.asStep()).asStep() }, 'collect-all')
	type _A = Check<Eq<typeof a, typeof b>>
	const f = v.input().object({ name: item, id: number() })
	type _F = Check<Eq<Extract<ReturnType<typeof f.execute>, { ok: true }>['value'], { name: string, id: number }>>
	expect(f.execute({ name: 'abc', id: 1 })).toEqual(success({ name: 'abc', id: 1 }))
	expect(a.run(success({ id: 1, name: 'a', tags: ['b'] }))).toEqual(b.run(success({ id: 1, name: 'a', tags: ['b'] })))
	const p = union([literal('auto'), v.input().number(), item])
	const q = union([literal('auto'), v.input().number().asStep(), item.asStep()])
	type _U = Check<Eq<typeof p, typeof q>>
	const r = v.input().union([literal('auto'), item])
	type _UF = Check<Eq<Extract<ReturnType<typeof r.execute>, { ok: true }>['value'], string>>
	expect(r.execute('abc')).toEqual(success('abc'))
	expect(p.run(success(false))).toEqual(q.run(success(false)))
	expect(p.run(success(false))).toMatchObject({ ok: false, error: [{ provenance: [{ kind: 'union', branchIndex: 0 }] }, { provenance: [{ kind: 'union', branchIndex: 1 }] }, { provenance: [{ kind: 'union', branchIndex: 2 }] }] })
	expect(p.run(success(3))).toEqual(success(3))
})

it('no-failure and recovery pipelines do not introduce phantom causes', () => {
	const identity = v.input()
	const a = array(identity)
	type _E = Check<Eq<ErrorOf<typeof a>, Issues<NotArray>>>
	type _O = Check<Eq<Output<typeof a>, unknown[]>>
	expect(a.run(success([1, 'x']))).toEqual(success([1, 'x']))
	const recovered = v.input().string().recover(() => 'fallback' as const)
	const r = array(recovered)
	type _RE = Check<Eq<ErrorOf<typeof r>, Issues<NotArray>>>
	expect(r.run(success([3]))).toEqual(success(['fallback']))
})

it('retains ownership and mode boundaries', () => {
	const item = v.input().string()
	const copy = { ...item }
	const ordinary = createPipeline({ mode: 'sync', steps: [string()] })
	let calls = 0
	const fake = { ...item, asStep: () => {
		calls++
		return string()
	} }
	expect(() => array(copy)).toThrow(/unowned configured Step/)
	expect(() => object({ name: { ...ordinary } })).toThrow(/unowned configured Step/)
	expect(() => union([fake])).toThrow(/unowned configured Step/)
	expect(calls).toBe(0)
	const asyncItem = createBuilder({ string }).async().input().string()
	const typed = v.input<string>().trim()
	const invalidIssue = v.input().transformToResult(() => failure('bad'))
	if (false) {
		// @ts-expect-error async child not accepted by sync structure
		array(asyncItem)
		// @ts-expect-error unknown child input required
		array(typed)
		// @ts-expect-error errors must be validation issues
		array(invalidIssue)
		// @ts-expect-error invalid object child mode
		v.input().object({ name: asyncItem })
		// @ts-expect-error invalid union child input
		union([typed])
		// @ts-expect-error callback not supported
		array(() => item)
	}
	expect(() => array(asyncItem as unknown as typeof item)).toThrow(/async child/)
})

it('recognizes only Pipelines built here, not proxies, heirs or primitives', () => {
	const fluent = v.input().string()
	const functional = createPipeline({ mode: 'sync', steps: [string()] })
	for (const pipeline of [fluent, functional]) {
		expect(Object.isFrozen(pipeline)).toBe(true)
		expect(Reflect.ownKeys(pipeline)).toEqual(Object.keys(pipeline))
		expect(object({ name: pipeline }).run(success({ name: 'a' }))).toEqual(success({ name: 'a' }))
		let traps = 0
		const proxy = new Proxy(pipeline, { get: (target, key, receiver) => {
			traps++
			return Reflect.get(target, key, receiver)
		} })
		expect(() => array(proxy)).toThrow(/unowned configured Step/)
		expect(() => object({ name: Object.create(pipeline) })).toThrow(/unowned configured Step/)
		expect(traps).toBe(0)
	}
	expect(Reflect.ownKeys(fluent)).toEqual(['mode', 'definition', 'execute', 'asStep', 'use'])
	expect(Reflect.ownKeys(functional)).toEqual(['mode', 'definition', 'execute', 'asStep'])
	expect(() => object({ name: 1 as never })).toThrow(TypeError)
	expect(() => array(null as never)).toThrow(TypeError)
})
