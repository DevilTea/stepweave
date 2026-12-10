import type { Output } from '../../../index'
import { expect, it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { literal } from '../../primitives/literal/literal'
import { number } from '../../primitives/number/number'
import { oneOf } from '../../primitives/oneOf/oneOf'
import { string } from '../../primitives/string/string'
import { record } from './record'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ record, number, oneOf, literal, string })
it('exhaustive record output with witness, including transformed keys', () => {
	const key = v.string()
		.transform(s => s.toLowerCase())
		.oneOf('a', 'b')
	const p = v.record({ key, value: v.number() })
	type _O = Check<Eq<Extract<ReturnType<typeof p.execute>, { ok: true }>['value'], Record<'a' | 'b', number>>>
	expect(p.execute({ A: 1, B: 2 }))
		.toEqual(success({ a: 1, b: 2 }))
	expect(p.execute({ A: 1 }))
		.toEqual(failure([{ path: ['b'], cause: { code: 'missingKey', payload: { key: 'b' } } }]))
	expect(p.execute({}))
		.toEqual(failure([{ path: ['a'], cause: { code: 'missingKey', payload: { key: 'a' } } }]))
	expect(p.execute({ A: 1, B: 2, C: 3 }).ok)
		.toBe(false)
	const direct = record({ key: literal('a'), value: number() })
	type _D = Check<Eq<Output<typeof direct>, Record<'a', number>>>
	expect(direct.run(success({})).ok)
		.toBe(false)
})
it('open record and mixed domain', () => {
	const p = v.record({ key: v.string(), value: v.number() })
	type _O = Check<Eq<Extract<ReturnType<typeof p.execute>, { ok: true }>['value'], Record<string, number>>>
	expect(p.execute({}))
		.toEqual(success({}))
	const r = p.execute({ ['__proto__']: 1 })
	expect(r.ok && Object.getPrototypeOf(r.value))
		.toBe(Object.prototype)
	expect(r.ok && Object.hasOwn(r.value, '__proto__'))
		.toBe(true)
	const key = v.string()
		.transform(s => s === 'id' ? 'id' as const : `data-${s}` as const)
	const m = v.record({ key, value: v.number(), requiredKeys: ['id'] })
	type _M = Check<Eq<Extract<ReturnType<typeof m.execute>, { ok: true }>['value'], Record<'id' | `data-${string}`, number>>>
	expect(m.execute({ x: 1 }).ok)
		.toBe(false)
	expect(m.execute({ id: 1, x: 2 }))
		.toEqual(success({ 'id': 1, 'data-x': 2 }))
})
it('numeric aliases and immutable witness', () => {
	const key = v.string()
		.transform(s => s === 'x' ? 1 as const : '1' as const)
	const p = v.record({ key, value: v.number(), requiredKeys: [1] })
	type _O = Check<Eq<Extract<ReturnType<typeof p.execute>, { ok: true }>['value'], Record<1 | '1', number>>>
	expect(p.execute({ x: 1 }))
		.toEqual(success({ 1: 1 }))
	expect(p.execute({ x: 1, y: 2 }).ok)
		.toBe(false)
	const keys: ['a', 'b'] = ['a', 'b']
	const q = v.record({ key: v.oneOf('a', 'b'), value: v.number(), requiredKeys: keys })
	keys.pop()
	expect(q.execute({ a: 1 }).ok)
		.toBe(false)
})
it('rejects incomplete and non-concrete witnesses at compile time', () => {
	if (false) {
		const key = v.oneOf('a', 'b')
		// @ts-expect-error arbitrary transform clears tail evidence
		v.record({ key: key.transform(x => x), value: v.number() })
		// @ts-expect-error missing b
		record({ key, value: v.number(), requiredKeys: ['a'] })
		// @ts-expect-error extra c
		v.record({ key, value: v.number(), requiredKeys: ['a', 'b', 'c'] })
		const either = 'a' as 'a' | 'b'
		// @ts-expect-error one value cannot represent both required members
		v.record({ key, value: v.number(), requiredKeys: [either] })
		const list: ('a' | 'b')[] = ['a', 'b']
		// @ts-expect-error unknown tuple width
		v.record({ key, value: v.number(), requiredKeys: list })
		const eitherList = ['a'] as ['a'] | ['b']
		// @ts-expect-error union of tuples is not an exhaustive witness
		v.record({ key, value: v.number(), requiredKeys: eitherList })
		// @ts-expect-error finite output from arbitrary transform needs witness
		v.record({ key: v.string()
			.transform(() => 'x' as const), value: v.number() })
	}
})

it('collects missing destinations without duplicating failed values or inheriting keys', () => {
	const p = v.record({ key: v.oneOf('a', 'b'), value: v.number(), requiredKeys: ['a', 'b'] }, 'collect-all')
	expect(p.execute({ a: 'invalid' }))
		.toEqual(failure([
			{ path: ['a'], cause: { code: 'notNumber', payload: { value: 'invalid' } } },
			{ path: ['b'], cause: { code: 'missingKey', payload: { key: 'b' } } },
		]))
	const q = v.record({ key: v.oneOf('toString'), value: v.number(), requiredKeys: ['toString'] })
	expect(q.execute({}).ok)
		.toBe(false)
	expect(q.execute({ toString: 1 }))
		.toEqual(success({ toString: 1 }))
})

it('validates actual terminal domains, invalidates later steps, rejects ambiguous members', () => {
	const key = v.string()
		.oneOf('a', 'b')
	const p = v.record({ key, value: v.number() })
	expect(p.execute({ a: 1 }).ok)
		.toBe(false)
	expect(p.execute({ a: 1, b: 2 }))
		.toEqual(success({ a: 1, b: 2 }))
	// The earlier shared pipeline is unaffected by creating a branch.
	const changed = key.transform(x => x === 'a' ? 'c' as const : 'd' as const)
	expect(changed.definition.steps.at(-1)?.evidence)
		.toBeUndefined()
	expect(key.definition.steps.at(-1)?.evidence)
		.toEqual({ kind: 'stepweave.validation/finite-members', members: ['a', 'b'] })
	if (false) {
		// @ts-expect-error tail cannot prove earlier narrower output equals full member set
		v.record({ key: v.literal('a')
			.oneOf('a', 'b'), value: v.number() })
		// @ts-expect-error one argument with a union type is not a complete member tuple
		v.record({ key: v.oneOf('a' as 'a' | 'b'), value: v.number() })
		// @ts-expect-error widened terminal arg is not a concrete domain
		v.record({ key: v.oneOf('a' as string), value: v.number() })
		// @ts-expect-error transform clears prior evidence
		v.record({ key: changed, value: v.number() })
	}
})

it('reports exact collision provenance and evaluates both children only in collect-all', () => {
	const key = v.string()
		.transform(s => s.toLowerCase())
	const input = { A: 1, a: 2 }
	const p = v.record({ key, value: v.number() })
	expect(p.execute(input))
		.toEqual(failure([{ path: ['a'], provenance: [{ kind: 'record-key' }], cause: { code: 'duplicateTransformedKey', payload: { value: input, firstKey: 'A', key: 'a', transformedKey: 'a', canonicalKey: 'a', firstIndex: 0, index: 1 } } }]))
	const shape = { key: v.literal('a'), value: v.number() }
	const keyError = { path: ['b'], provenance: [{ kind: 'record-key' }], cause: { code: 'notLiteral', payload: { value: 'b', expected: 'a' } } }
	expect(v.record(shape)
		.execute({ b: false }))
		.toEqual(failure([keyError]))
	expect(v.record(shape, 'collect-all')
		.execute({ b: false }))
		.toEqual(failure([keyError, { path: ['b'], cause: { code: 'notNumber', payload: { value: false } } }, { path: ['a'], cause: { code: 'missingKey', payload: { key: 'a' } } }]))
})

it('snapshots symbol witnesses, skips inherited and nonenumerable source keys and rejects invalid configuration', () => {
	const key = Symbol('key')
	const shape = { key: v.literal(key), value: v.number() }
	const p = v.record(shape)
	type _O = Check<Eq<Extract<ReturnType<typeof p.execute>, { ok: true }>['value'], Record<typeof key, number>>>
	expect(p.execute({ [key]: 123 }))
		.toEqual(success({ [key]: 123 }))
	expect(p.execute(Object.create({ [key]: 123 })).ok)
		.toBe(false)
	expect(p.execute(Object.defineProperty({}, key, { value: 123 })).ok)
		.toBe(false)
	expect(p.execute([]))
		.toEqual(failure([{ path: [], cause: { code: 'notObject', payload: { value: [] } } }]))
	expect(p.definition.steps[0]?.evidence)
		.toEqual({ kind: 'stepweave.validation/record-required-keys', members: [key] })
	for (const requiredKeys of [undefined, null, 'a', [false], Array.from({ length: 1 })]) {
		expect(() => record({ key: v.string(), value: v.number(), requiredKeys } as never))
			.toThrow(TypeError)
	}
	const finite = v.oneOf('a', 'b')
	const optional: { key: typeof finite, value: ReturnType<typeof v.number>, requiredKeys?: ['a'] } = { key: finite, value: v.number() }
	const alternative = Math.random() < 0.5 ? { key: v.literal('a'), value: v.number() } : { key: v.literal('b'), value: v.number() }
	if (false) {
		// @ts-expect-error optional witness may weaken the inferred complete domain
		record(optional)
		// @ts-expect-error alternative shapes cannot promise both required domains
		v.record(alternative)
	}
})
