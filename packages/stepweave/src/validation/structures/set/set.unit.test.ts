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
