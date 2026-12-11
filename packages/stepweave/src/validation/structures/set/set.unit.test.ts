import type { ErrorOf, Output } from '../../../index'
import { runInNewContext } from 'node:vm'
import { expect, it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { literal } from '../../primitives/literal/literal'
import { string } from '../../primitives/string/string'
import { unknown } from '../../primitives/unknown/unknown'
import { set } from './set'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ set, string, unknown, literal })
it('infers direct and fluent Set outputs and collision payloads', () => {
	const _direct = set(v.literal('x'))
	type _Direct = Check<Eq<Output<typeof _direct>, Set<'x'>>>
	type _Payload = Check<Eq<Extract<ErrorOf<typeof _direct>[number]['cause'], { code: 'duplicateTransformedItem' }>['payload']['transformedItem'], 'x'>>
	const p = v.set(v.string())
	type _Fluent = Check<Eq<Extract<ReturnType<typeof p.execute>, { ok: true }>['value'], Set<string>>>
	const input = new Set(['b', 'a'])
	const result = p.execute(input)
	expect(result)
		.toEqual(success(input))
	expect(result.ok && result.value).not.toBe(input)
	expect(result.ok && [...result.value])
		.toEqual(['b', 'a'])
	if (false) {
		// @ts-expect-error async child is not a synchronous validation child
		v.set(v.async()
			.string())
		// @ts-expect-error child input must admit unknown
		set(v.input<string>()
			.string())
	}
})
it('reports exact first owner and visits all duplicates only in collect-all', () => {
	const input = new Set(['a', 'A', 'a '])
	const item = v.string()
		.transform(s => s.trim()
			.toLowerCase())
	const duplicate = (item: string, index: number) => ({ path: [index], cause: { code: 'duplicateTransformedItem', payload: { value: input, firstItem: 'a', item, transformedItem: 'a', firstIndex: 0, index } } })
	expect(v.set(item)
		.execute(input))
		.toEqual(failure([duplicate('A', 1)]))
	expect(v.set(item, 'collect-all')
		.execute(input))
		.toEqual(failure([duplicate('A', 1), duplicate('a ', 2)]))
	expect(v.set(v.string(), 'collect-all')
		.execute(new Set([1, 'a', false])))
		.toEqual(failure([
			{ path: [0], cause: { code: 'notText', payload: { value: 1 } } },
			{ path: [2], cause: { code: 'notText', payload: { value: false } } },
		]))
})
it('uses native equality and requires a genuine Set', () => {
	const source = new Set(['a', 'b'])
	for (const transform of [() => NaN, (s: string) => s === 'a' ? -0 : 0]) {
		expect(v.set(v.string()
			.transform(transform))
			.execute(source).ok)
			.toBe(false)
	}
	const shared = {}
	expect(v.set(v.string()
		.transform(() => shared))
		.execute(source).ok)
		.toBe(false)
	expect(v.set(v.string()
		.transform(() => ({})))
		.execute(source))
		.toEqual(success(new Set([{}, {}])))
	for (const value of [null, [], Object.create(Set.prototype), new Proxy(new Set(), {})]) {
		const r = v.set(v.unknown())
			.execute(value)
		expect(r.ok)
			.toBe(false)
		if (r.ok)
			throw new Error('Invalid collection accepted')
		expect(r.error[0].path)
			.toEqual([])
		expect(r.error[0].cause.code)
			.toBe('notSet')
		expect(r.error[0].cause.payload.value)
			.toBe(value)
	}
	expect(v.set(v.string())
		.execute(runInNewContext('new Set(["a"])')))
		.toEqual(success(new Set(['a'])))
})
it('snapshots source before children, ignoring overridden iterators', () => {
	const source = new Set(['a', 'b'])
	Object.defineProperty(source, Symbol.iterator, { value: () => {
		throw new Error('override')
	} })
	const visited: string[] = []
	const p = v.set(v.string()
		.transform((s) => {
			visited.push(s)
			source.delete('b')
			source.add('c')
			return s
		}))
	expect(p.execute(source))
		.toEqual(success(new Set(['a', 'b'])))
	expect(visited)
		.toEqual(['a', 'b'])
})

it('dedupes only successful transformed items, retaining native equality and order', () => {
	const items = new Set(['B', 'A', 'b', 'a', 'C'])
	const visited: string[] = []
	const child = v.string()
		.transform((s) => {
			visited.push(s)
			return s.toLowerCase()
		})
	const p = v.set(child, { onDuplicate: 'dedupe' })
	const r = p.execute(items)
	expect(r)
		.toEqual(success(new Set(['b', 'a', 'c'])))
	expect(r.ok && [...r.value])
		.toEqual(['b', 'a', 'c'])
	expect(visited)
		.toEqual([...items])
	expect(v.set(child, { onDuplicate: 'dedupe', policy: 'collect-all' })
		.execute(new Set(['A', 'a', 1, 2])))
		.toEqual(failure([
			{ path: [2], cause: { code: 'notText', payload: { value: 1 } } },
			{ path: [3], cause: { code: 'notText', payload: { value: 2 } } },
		]))
	expect(v.set(child, { onDuplicate: 'dedupe' })
		.execute(new Set(['A', 'a', 1, 2])))
		.toEqual(failure([
			{ path: [2], cause: { code: 'notText', payload: { value: 1 } } },
		]))
	for (const transform of [() => NaN, (s: string) => s === 'A' ? -0 : 0]) {
		const result = v.set(v.string()
			.transform(transform), { onDuplicate: 'dedupe' })
			.execute(new Set(['A', 'a']))
		expect(result.ok && result.value.size)
			.toBe(1)
	}
	const shared = {}
	expect(v.set(v.string()
		.transform(() => shared), { onDuplicate: 'dedupe' })
		.execute(new Set(['A', 'a'])))
		.toEqual(success(new Set([shared])))
	expect(v.set(v.string()
		.transform(() => ({})), { onDuplicate: 'dedupe' })
		.execute(new Set(['A', 'a'])))
		.toEqual(success(new Set([{}, {}])))
})

it('only removes own duplicate failures when dedupe is statically guaranteed', () => {
	const child = v.literal('x')
	const _direct = set(child, { onDuplicate: 'dedupe' })
	type _D = Check<Eq<ErrorOf<typeof _direct>[number]['cause']['code'], 'notSet' | 'notLiteral'>>
	const _fluent = v.set(child, { onDuplicate: 'dedupe' })
	type _F = Check<Eq<Extract<ReturnType<typeof _fluent.execute>, { ok: false }>['error'][number]['cause']['code'], 'notSet' | 'notLiteral'>>
	const _default = set(child)
	type _Default = Check<Eq<ErrorOf<typeof _default>[number]['cause']['code'], 'notSet' | 'notLiteral' | 'duplicateTransformedItem'>>
	const _explicitReject = set(child, { onDuplicate: 'reject' })
	type _Reject = Check<Eq<ErrorOf<typeof _explicitReject>[number]['cause']['code'], 'notSet' | 'notLiteral' | 'duplicateTransformedItem'>>
	const options: { onDuplicate?: 'dedupe' } = {}
	const _optional = set(child, options)
	type _Optional = Check<Eq<ErrorOf<typeof _optional>[number]['cause']['code'], 'notSet' | 'notLiteral' | 'duplicateTransformedItem'>>
	const mode = Math.random() < 0.5 ? 'dedupe' : 'reject'
	const _dynamic = set(child, { onDuplicate: mode })
	type _Dynamic = Check<Eq<ErrorOf<typeof _dynamic>[number]['cause']['code'], 'notSet' | 'notLiteral' | 'duplicateTransformedItem'>>
	const inner = v.set(v.string()
		.transform(s => s.toLowerCase()))
	const outer = v.set(inner, { onDuplicate: 'dedupe' })
	type _ChildCollision = Check<Eq<Extract<ReturnType<typeof outer.execute>, { ok: false }>['error'][number]['cause']['code'], 'notSet' | 'notText' | 'duplicateTransformedItem'>>
	const source = new Set(['A', 'a'])
	expect(outer.execute(new Set([source])))
		.toEqual(failure([{ path: [0, 1], cause: { code: 'duplicateTransformedItem', payload: { value: source, firstItem: 'A', item: 'a', transformedItem: 'a', firstIndex: 0, index: 1 } } }]))
	if (false) {
		// @ts-expect-error cannot claim dedupe while omitting the options argument
		set<typeof child, [{ onDuplicate: 'dedupe' }]>(child)
		// @ts-expect-error unsupported duplicate policy
		v.set(child, { onDuplicate: 'keep-first' })
		// @ts-expect-error unsupported traversal policy
		v.set(child, { policy: 'all' })
	}
})

it('snapshots normalized options and rejects invalid configuration', () => {
	const options: { onDuplicate: 'dedupe' | 'reject', policy: 'fail-fast' | 'collect-all' } = { onDuplicate: 'dedupe', policy: 'collect-all' }
	const p = v.set(v.string()
		.transform(s => s.toLowerCase()), options)
	options.onDuplicate = 'reject'
	options.policy = 'fail-fast'
	expect(p.execute(new Set(['A', 'a'])))
		.toEqual(success(new Set(['a'])))
	expect(p.definition.steps[0]?.evidence)
		.toEqual({ kind: 'stepweave.validation/set-options', onDuplicate: 'dedupe', policy: 'collect-all' })
	expect(Object.isFrozen(p.definition.steps[0]?.evidence))
		.toBe(true)
	for (const invalid of [null, [], 5, 'bad', { onDuplicate: 'bad' }, { onDuplicate: null }, { policy: 'bad' }, { policy: null }]) {
		expect(() => set(v.string(), invalid as never))
			.toThrow(TypeError)
	}
})

it('recovers an undefined first owner at index zero from the original snapshot', () => {
	const source = new Set([undefined, 'a'])
	const item = v.unknown()
		.transform(() => {
			source.delete(undefined)
			return 0
		})
	expect(v.set(item)
		.execute(source))
		.toEqual(failure([{ path: [1], cause: { code: 'duplicateTransformedItem', payload: { value: source, firstItem: undefined, item: 'a', transformedItem: 0, firstIndex: 0, index: 1 } } }]))
})
