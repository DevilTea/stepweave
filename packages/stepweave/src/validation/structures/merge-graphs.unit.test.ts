import assert from 'node:assert/strict'
import fc from 'fast-check'
import { it } from 'vitest'
import { mergeGraphs } from './merge-graphs'

function merge(...outputs: [unknown, ...unknown[]]) {
	const r = mergeGraphs(outputs)
	assert(r.ok)
	return r.value as Record<PropertyKey, any>
}
it('retains equal roots without reading getters and distinguishes signed zero and NaN', () => {
	const object = { get x() {
		throw new Error('unexpected read')
	} }
	for (const value of [object, [], new Map(), new Set(), new Date(), () => 1, NaN, -0, undefined, 42n, Symbol('x')]) {
		const r = mergeGraphs([value, value, value])
		assert(r.ok && Object.is(r.value, value))
	}
	assert.deepEqual(mergeGraphs([0, -0]), { ok: false, error: { path: [], payload: { reason: 'differentValues', leftValue: 0, rightValue: -0, branchIndices: [0, 1] } } })
})
it('does not merge distinct opaque references or incompatible plain prototypes', () => {
	for (const [a, b] of [[[], []], [new Set(), new Set()], [new Map(), new Map()], [new Date(0), new Date(0)], [() => 1, () => 1]]) {
		const r = mergeGraphs([{ a }, { a: b }])
		assert(!r.ok && r.error.payload.reason === 'differentReferences')
		assert.deepEqual(r.error.path, ['a'])
		assert.equal(r.error.payload.leftValue, a)
		assert.equal(r.error.payload.rightValue, b)
	}
	const nullProto = Object.assign(Object.create(null), { x: 1 })
	assert.deepEqual(mergeGraphs([nullProto, {}]), { ok: false, error: { path: [], payload: { reason: 'incompatiblePrototype', leftValue: nullProto, rightValue: {}, branchIndices: [0, 1] } } })
	const r = merge(nullProto, Object.assign(Object.create(null), { y: 2 }))
	assert.equal(Object.getPrototypeOf(r), null)
	assert.equal(r.x, 1)
	assert.equal(r.y, 2)
})
it('merges all own keys and snapshots accessor values once on original receiver', () => {
	const key = Symbol('hidden')
	let reads = 0
	const a = Object.defineProperties({ ['__proto__']: 1 }, {
		hidden: { value: 3 },
		[key]: { value: 4 },
		computed: { get() {
			assert.equal(this, a)
			reads++
			return 5
		} },
	})
	const b: Record<string, unknown> = { hidden: 3 }
	b.other = b
	const r = merge({ shared: a }, { shared: b }, { alias: a })
	const child = r.shared
	assert.equal(child, r.alias)
	assert.equal(child.other, child)
	assert.equal(child.hidden, 3)
	assert.equal(child[key], 4)
	assert.equal(child.computed, 5)
	assert.equal(Reflect.get(child, '__proto__'), 1)
	assert.equal(Object.getPrototypeOf(child), Object.prototype)
	assert.equal(Object.getOwnPropertyDescriptor(child, 'hidden')!.enumerable, true)
	assert.equal(Object.getOwnPropertyDescriptor(child, key)!.enumerable, false)
	assert.equal(Object.getOwnPropertyDescriptor(child, 'computed')!.get, undefined)
	assert.equal(reads, 1)
	assert.equal(Object.hasOwn(a, 'other'), false)
	assert.equal(Object.hasOwn(b, 'computed'), false)
})
it('rejects incompatible non-enumerable own field values', () => {
	const a = Object.defineProperty({}, 'hidden', { value: 3 })
	const r = mergeGraphs([a, { hidden: 4 }])
	assert.deepEqual(r, { ok: false, error: { path: ['hidden'], payload: { reason: 'differentValues', leftValue: 3, rightValue: 4, branchIndices: [0, 1] } } })
})
it('retains cross-branch aliases and compatible cycles without mutating sources', () => {
	const a: Record<string, unknown> = { x: 1 }
	const b: Record<string, unknown> = { y: 2 }
	a.self = a
	b.self = b
	const r = merge({ shared: a }, { shared: b }, { later: a })
	assert.equal(r.shared, r.later)
	assert.equal(r.shared.self, r.shared)
	assert.equal(r.shared.x, 1)
	assert.equal(r.shared.y, 2)
	assert.notEqual(r.shared, a)
	assert.equal(Object.hasOwn(a, 'y'), false)
})
it('rejects graph equivalence forcing distinct objects from the same branch to alias', () => {
	const shared = {}
	const first = { a: shared, b: shared }
	const splitA = {}
	const splitB = {}
	const r = mergeGraphs([first, { a: splitA, b: splitB }, { extra: shared }])
	assert.deepEqual(r, { ok: false, error: { path: ['b'], payload: { reason: 'incompatibleGraph', leftValue: shared, rightValue: splitB, branchIndices: [0, 1, 2] } } })
	const a: Record<string, unknown> = {}
	a.next = a
	const b = { next: {} }
	const cycle = mergeGraphs([a, b])
	assert(!cycle.ok && cycle.error.payload.reason === 'incompatibleGraph')
	assert.deepEqual(cycle.error.path, ['next'])
})
it('handles deeply nested graph success and conflict without recursive calls', () => {
	const depth = 12000
	let a: unknown = { x: 1 }
	let b: unknown = { y: 2 }
	let c: unknown = { x: 3 }
	for (let i = 0; i < depth; i++) {
		a = { next: a }
		b = { next: b }
		c = { next: c }
	}
	let value = merge(a, b)
	for (let i = 0; i < depth; i++) value = value.next
	assert.deepEqual(value, { x: 1, y: 2 })
	const r = mergeGraphs([a, c])
	assert(!r.ok)
	assert.equal(r.error.path.length, depth + 1)
	assert(r.error.path.slice(0, depth)
		.every(key => key === 'next'))
	assert.equal(r.error.path.at(-1), 'x')
})
it('preserves compatible field constraints for generated overlapping branches and permutations', () => {
	fc.assert(fc.property(fc.dictionary(fc.string({ maxLength: 5 }), fc.integer(), { maxKeys: 20 }), fc.array(fc.boolean(), { minLength: 20, maxLength: 20 }), (source, masks) => {
		const entries = Object.entries(source)
		const a = Object.fromEntries(entries.filter((_, i) => masks[i]))
		const b = Object.fromEntries(entries.filter((_, i) => !masks[i] || i % 2 === 0))
		const c = Object.fromEntries(entries.filter((_, i) => i % 3 === 0))
		for (const outputs of [[a, b, c], [b, c, a], [c, a, b]] as const) {
			const r = merge(...outputs)
			const expected = Object.fromEntries(entries)
			assert.deepEqual(r, expected)
			assert.equal(mergeGraphs([r, expected]).ok, true)
		}
	}), { seed: 20261211, numRuns: 100 })
})
it('propagates getter exceptions and skips root mismatch traversal', () => {
	const a = { get x() {
		throw new Error('getter')
	} }
	assert.throws(() => mergeGraphs([a, {}]), /getter/)
	assert.equal(mergeGraphs([a, 1]).ok, false)
})

it('preserves generated cyclic graph topology across three independently projected branches', () => {
	fc.assert(fc.property(fc.array(fc.nat(20), { minLength: 1, maxLength: 20 }), (links) => {
		const make = (branch: number) => {
			const nodes = links.map((_, i): Record<string, unknown> => ({ [`field${branch}`]: i }))
			for (let i = 0; i < nodes.length; i++)
				nodes[i]!.next = nodes[links[i]! % nodes.length]
			return Object.fromEntries(nodes.map((node, i) => [`node${i}`, node]))
		}
		const branches = [make(0), make(1), make(2)] as const
		const result = merge(...branches)
		const nodes = links.map((_, i) => result[`node${i}`])
		assert.equal(new Set(nodes).size, links.length)
		for (let i = 0; i < nodes.length; i++) {
			assert.equal(nodes[i].next, nodes[links[i]! % nodes.length])
			for (let branch = 0; branch < branches.length; branch++) {
				assert.equal(nodes[i][`field${branch}`], i)
				assert.notEqual(nodes[i], branches[branch]![`node${i}`])
			}
		}
	}), { seed: 20261212, numRuns: 100 })
})
