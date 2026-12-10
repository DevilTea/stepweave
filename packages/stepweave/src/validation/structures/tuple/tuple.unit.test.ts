import type { Output } from '../../../index'
import { expect, it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { array, boolean, literal, number, string, union } from '../../../validation'
import { tuple } from './tuple'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ tuple, array, string, number, boolean, literal, union })
it('multiple fixed spreads, mixed item and rest, exact tuple outputs', () => {
	const a = v.tuple([v.literal(1), v.literal(2)])
	const b = v.tuple([v.literal(3), v.literal(4)])
	const p = v.tuple([{ spread: a, take: 2 }, { spread: b, take: 2 }])
	type _P = Check<Eq<Extract<ReturnType<typeof p.execute>, { ok: true }>['value'], [1, 2, 3, 4]>>
	expect(p.execute([1, 2, 3, 4]))
		.toEqual(success([1, 2, 3, 4]))
	const q = v.tuple([{ spread: a, take: 2 }, { spread: v.array(v.boolean()), take: 'rest' }, { spread: b, take: 2 }, v.string()])
	type _Q = Check<Eq<Extract<ReturnType<typeof q.execute>, { ok: true }>['value'], [1, 2, ...boolean[], 3, 4, string]>>
	expect(q.execute([1, 2, true, false, 3, 4, 'x']))
		.toEqual(success([1, 2, true, false, 3, 4, 'x']))
	expect(q.execute([1, 2, 3, 4, 'x']))
		.toEqual(success([1, 2, 3, 4, 'x']))
	const changed = v.tuple([{ spread: v.array(v.number())
		.transform(xs => [xs.length] as const), take: 3 }, { spread: b, take: 2 }])
	type _C = Check<Eq<Extract<ReturnType<typeof changed.execute>, { ok: true }>['value'], [number, 3, 4]>>
	expect(changed.execute([7, 8, 9, 3, 4]))
		.toEqual(success([3, 3, 4]))
	const maybe = v.tuple([{ spread: v.union([v.tuple([]), v.tuple([v.boolean()])]), take: 'rest' }, v.number()])
	type _M = Check<Eq<Extract<ReturnType<typeof maybe.execute>, { ok: true }>['value'], [number] | [boolean, number]>>
	expect(maybe.execute([1]))
		.toEqual(success([1]))
	if (false) {
		// @ts-expect-error non-array output
		v.tuple([{ spread: v.string(), take: 1 }])
		// @ts-expect-error missing boundary after arbitrary array transform
		v.tuple([{ spread: v.array(v.number())
			.transform(x => x) }])
		// @ts-expect-error async child
		v.tuple([{ spread: v.async()
			.array(v.string()), take: 1 }])
	}
	expect(() => v.tuple([{ spread: a, take: 'rest' }, { spread: b, take: 'rest' }] as never))
		.toThrow(/multiple rest/)
})
it('one child per segment and failure projection in original input coordinates', () => {
	const p = v.tuple([{ spread: v.array(v.number()), take: 2 }, v.boolean(), { spread: v.array(v.string()), take: 2 }], 'collect-all')
	const r = p.execute([1, 'x', true, 'a', 99])
	expect(r)
		.toEqual(failure([
			{ path: [1], cause: { code: 'notNumber', payload: { value: 'x' } }, provenance: [{ kind: 'tuple-spread', startIndex: 0, endIndexExclusive: 2 }] },
			{ path: [4], cause: { code: 'notText', payload: { value: 99 } }, provenance: [{ kind: 'tuple-spread', startIndex: 3, endIndexExclusive: 5 }] },
		]))
	const _d = tuple([{ spread: array(number()), take: 2 }, { spread: array(string()), take: 2 }])
	type _D = Check<Eq<Output<typeof _d>, [...(number | string)[]]>>
	const zero = v.tuple([{ spread: v.tuple([]), take: 0 }, v.string()])
	expect(zero.execute(['x']))
		.toEqual(success(['x']))
})

it('long configuration inference and definition boundaries', () => {
	const n = v.number()
	const spread = { spread: v.tuple([n, n]), take: 2 } as const
	const p = v.tuple([spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread, spread])
	type _L = Check<Eq<Extract<ReturnType<typeof p.execute>, { ok: true }>['value']['length'], 160>>
	expect(p.execute(Array.from({ length: 160 })
		.fill(1)))
		.toEqual(success(Array.from({ length: 160 })
			.fill(1)))
	expect(p.definition.steps[0]!.children.map(x => x.role))
		.toEqual(Array.from({ length: 80 }, (_, i) => `spread:${i}`))
	expect((p.definition.steps[0]!.params[0] as { take: number }[])[0]!.take)
		.toBe(2)
})

it('checks shape and original length before running children', () => {
	const calls: unknown[] = []
	const child = v.number()
		.transform((x) => {
			calls.push(x)
			return x
		})
	const fixed = v.tuple([child, child])
	expect(fixed.execute(null))
		.toEqual(failure([{ path: [], cause: { code: 'notArray', payload: { value: null } } }]))
	expect(fixed.execute([1]))
		.toEqual(failure([{ path: [], cause: { code: 'notLength', payload: { value: [1], expected: 2, length: 1 } } }]))
	const rest = v.tuple([child, { spread: v.array(child), take: 'rest' }, child])
	expect(rest.execute([1]))
		.toEqual(failure([{ path: [], cause: { code: 'notMinLength', payload: { value: [1], minimum: 2, length: 1 } } }]))
	expect(calls)
		.toEqual([])
	expect(v.tuple([])
		.execute([]))
		.toEqual(success([]))
	expect(v.tuple([v.array(v.number())])
		.execute([[1, 2]]))
		.toEqual(success([[1, 2]]))
})

it('preserves nested provenance, root failures and independent policies', () => {
	const inner = v.tuple([{ spread: v.array(v.union([v.boolean(), v.number()])), take: 'rest' }])
	const p = v.tuple([v.string(), { spread: inner, take: 1 }])
	expect(p.execute(['x', 'bad']))
		.toEqual(failure([
			{ path: [1], cause: { code: 'notBoolean', payload: { value: 'bad' } }, provenance: [{ kind: 'tuple-spread', startIndex: 1, endIndexExclusive: 2 }, { kind: 'tuple-spread', startIndex: 0, endIndexExclusive: 1 }, { kind: 'union', branchIndex: 0 }] },
			{ path: [1], cause: { code: 'notNumber', payload: { value: 'bad' } }, provenance: [{ kind: 'tuple-spread', startIndex: 1, endIndexExclusive: 2 }, { kind: 'tuple-spread', startIndex: 0, endIndexExclusive: 1 }, { kind: 'union', branchIndex: 1 }] },
		]))
	const empty = v.tuple([v.string(), { spread: v.tuple([v.number()]), take: 0 }])
	expect(empty.execute(['x']))
		.toEqual(failure([{ path: [], cause: { code: 'notLength', payload: { value: [], expected: 1, length: 0 } }, provenance: [{ kind: 'tuple-spread', startIndex: 1, endIndexExclusive: 1 }] }]))
	const config = [v.number(), { spread: v.array(v.boolean()), take: 2 }, v.string()] as const
	const input = ['x', 'a', 'b', 0]
	const all = v.tuple(config, 'collect-all')
		.execute(input)
	expect(all)
		.toEqual(failure([
			{ path: [0], cause: { code: 'notNumber', payload: { value: 'x' } } },
			{ path: [1], cause: { code: 'notBoolean', payload: { value: 'a' } }, provenance: [{ kind: 'tuple-spread', startIndex: 1, endIndexExclusive: 3 }] },
			{ path: [3], cause: { code: 'notText', payload: { value: 0 } } },
		]))
	expect(v.tuple(config)
		.execute(input))
		.toEqual(failure([{ path: [0], cause: { code: 'notNumber', payload: { value: 'x' } } }]))
})

it('rejects malformed descriptors, unsafe widths and unowned children', () => {
	const child = v.tuple([])
	for (const config of [null, {}, [null], [undefined], Array.from({ length: 1 }), [{ spread: v.array(v.number())
		.transform(x => x) }], [{ spread: child, take: 0, extra: true }], [Object.create({ spread: child, take: 0 })], [{ spread: { ...child }, take: 0 }], [{ ...child }]]) {
		expect(() => tuple(config as never))
			.toThrow(TypeError)
	}
	const sparse = [child]
	sparse.length = 2
	expect(() => tuple(sparse))
		.toThrow(TypeError)
	for (const take of [-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1, '2']) {
		expect(() => tuple([{ spread: child, take }] as never))
			.toThrow(TypeError)
	}
	expect(() => tuple([{ spread: child, take: Number.MAX_SAFE_INTEGER }, child]))
		.toThrow(TypeError)
	const invalid = v.array(v.number())
		.transform(() => 42)
	expect(() => tuple([{ spread: invalid, take: 0 }] as never)
		.run(success([])))
		.toThrow(/spread child must output array/)
})

it('snapshots execution plan and input length, freshly materializes dense slices and outputs', () => {
	const input = ['a', 1, 2, true]
	const mutate = v.string()
		.transform((value) => {
			input.push(false)
			return value
		})
	const seg = { spread: v.array(v.number()), take: 'rest' as const }
	const config = [mutate, seg, v.boolean()]
	const p = v.tuple(config)
	config.splice(0)
	expect(p.execute(input))
		.toEqual(success(['a', 1, 2, true]))
	const original = [1, 2]
	let seen: unknown
	const slice = v.array(v.number())
		.transform((xs) => {
			seen = xs
			xs.push(3)
			return xs
		})
	expect(v.tuple([{ spread: slice, take: 2 }])
		.execute(original))
		.toEqual(success([1, 2, 3]))
	expect(seen).not.toBe(original)
	expect(original)
		.toEqual([1, 2])
	const sparse = [1, 2]
	delete sparse[1]
	const dense = v.tuple([{ spread: v.array(v.literal(undefined)), take: 1 }])
		.execute(Array.from({ length: 1 }))
	expect(dense)
		.toEqual(success([undefined]))
	expect(v.tuple([{ spread: v.array(v.number()), take: 2 }])
		.execute(sparse))
		.toEqual(failure([{ path: [1], cause: { code: 'notNumber', payload: { value: undefined } }, provenance: [{ kind: 'tuple-spread', startIndex: 0, endIndexExclusive: 2 }] }]))
})

it('optional output slots disappear rather than padding later tuple items', () => {
	const optional = v.array(v.number())
		.transform((xs): [number?] => xs.length ? [xs[0]!] : [])
	const p = v.tuple([{ spread: optional, take: 'rest' }, v.string()])
	type _O = Check<Eq<Extract<ReturnType<typeof p.execute>, { ok: true }>['value'], [string] | [number | undefined, string]>>
	expect(p.execute(['x']))
		.toEqual(success(['x']))
	expect(p.execute([1, 'x']))
		.toEqual(success([1, 'x']))
})
