import type { ErrorOf, Output } from '../../../index'
import { runInNewContext } from 'node:vm'
import { expect, it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { literal } from '../../primitives/literal/literal'
import { number } from '../../primitives/number/number'
import { string } from '../../primitives/string/string'
import { unknown } from '../../primitives/unknown/unknown'
import { map } from './map'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ map, literal, number, string, unknown })
it('infers exact Map output and collision payloads', () => {
	const _direct = map({ key: v.literal('a'), value: number() })
	type _Direct = Check<Eq<Output<typeof _direct>, Map<'a', number>>>
	type _Payload = Check<Eq<Extract<ErrorOf<typeof _direct>[number]['cause'], { code: 'duplicateTransformedKey' }>['payload']['transformedKey'], 'a'>>
	const p = v.map({ key: v.unknown(), value: v.number() })
	type _Fluent = Check<Eq<Extract<ReturnType<typeof p.execute>, { ok: true }>['value'], Map<unknown, number>>>
	const key = {}
	const source = new Map<unknown, number>([[1, 1], ['1', 2], [key, 3]])
	const r = p.execute(source)
	expect(r)
		.toEqual(success(source))
	expect(r.ok && r.value).not.toBe(source)
	expect(r.ok && [...r.value.keys()])
		.toEqual([1, '1', key])
	if (false) {
		// @ts-expect-error async child is not supported
		v.map({ key: v.async()
			.string(), value: number() })
		// @ts-expect-error child input must admit unknown
		map({ key: string(), value: v.input<number>()
			.number() })
	}
})
it('checks both children only in collect-all and prefixes their roles', () => {
	const shape = { key: v.string(), value: v.number() }
	const source = new Map([[false, 'bad']])
	const k = { path: [0, 'key'], cause: { code: 'notText', payload: { value: false } } }
	const val = { path: [0, 'value'], cause: { code: 'notNumber', payload: { value: 'bad' } } }
	expect(v.map(shape)
		.execute(source))
		.toEqual(failure([k]))
	expect(v.map(shape, 'collect-all')
		.execute(source))
		.toEqual(failure([k, val]))
})
it('only fully successful entries claim a destination', () => {
	const source = new Map<unknown, unknown>([['A', 'bad'], ['a', 2], ['a ', 3], [' A', 4]])
	const shape = { key: v.string()
		.transform(s => s.trim()
			.toLowerCase()), value: v.number() }
	const duplicate = (key: string, index: number) => ({ path: [index, 'key'], cause: { code: 'duplicateTransformedKey', payload: { value: source, firstKey: 'a', key, transformedKey: 'a', firstIndex: 1, index } } })
	expect(v.map(shape, 'collect-all')
		.execute(source))
		.toEqual(failure([
			{ path: [0, 'value'], cause: { code: 'notNumber', payload: { value: 'bad' } } },
			duplicate('a ', 2),
			duplicate(' A', 3),
		]))
})
it('uses native key equality and brand checks', () => {
	const source = new Map([['a', 1], ['b', 2]])
	for (const transform of [() => NaN, (s: string) => s === 'a' ? -0 : 0]) {
		expect(v.map({ key: v.string()
			.transform(transform), value: number() })
			.execute(source).ok)
			.toBe(false)
	}
	const key = {}
	expect(v.map({ key: v.string()
		.transform(() => key), value: number() })
		.execute(source).ok)
		.toBe(false)
	expect(v.map({ key: v.string()
		.transform(() => ({})), value: number() })
		.execute(source))
		.toEqual(success(new Map([[{}, 1], [{}, 2]])))
	const p = v.map({ key: v.unknown(), value: v.unknown() })
	for (const value of [null, [], Object.create(Map.prototype), new Proxy(new Map(), {})]) {
		const r = p.execute(value)
		expect(r.ok)
			.toBe(false)
		if (r.ok)
			throw new Error('Invalid collection accepted')
		expect(r.error[0].path)
			.toEqual([])
		expect(r.error[0].cause.code)
			.toBe('notMap')
		expect(r.error[0].cause.payload.value)
			.toBe(value)
	}
	expect(p.execute(runInNewContext('new Map([["a", 1]])')))
		.toEqual(success(new Map([['a', 1]])))
})
it('snapshots entry values and ignores iterator overrides', () => {
	const source = new Map([['a', 1], ['b', 2]])
	Object.defineProperty(source, Symbol.iterator, { value: () => {
		throw new Error('override')
	} })
	const key = v.string()
		.transform((s) => {
			source.set('b', 20)
			source.set('c', 3)
			return s
		})
	expect(v.map({ key, value: number() })
		.execute(source))
		.toEqual(success(new Map([['a', 1], ['b', 2]])))
})

it('reports collision ownership from the initial entry snapshot after input mutation', () => {
	const source = new Map([['A', 1], ['a', 2]])
	const key = v.string()
		.transform((s) => {
			source.delete('A')
			return s.toLowerCase()
		})
	expect(v.map({ key, value: number() })
		.execute(source))
		.toEqual(failure([{ path: [1, 'key'], cause: { code: 'duplicateTransformedKey', payload: { value: source, firstKey: 'A', key: 'a', transformedKey: 'a', firstIndex: 0, index: 1 } } }]))
})
