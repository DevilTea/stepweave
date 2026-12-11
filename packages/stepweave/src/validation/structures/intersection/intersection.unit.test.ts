import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { literal, number, object, string, union } from '../../../validation'
import { intersection } from './intersection'

const v = createBuilder({ intersection, object, number, string, literal, union })
function constant<T>(value: T) {
	return createBuilder()
		.transform(() => value)
}
it('runs all successful branches on the original input and merges nested outputs', () => {
	const input = { nested: { x: 1, y: 2 } }
	const seen: unknown[] = []
	const identity = v.transform((value) => {
		seen.push(value)
		return value
	})
	const p = v.intersection([
		identity.object({ nested: v.object({ x: v.number() }) }),
		identity.object({ nested: v.object({ y: v.number() }) }),
	])
	assert.deepEqual(p.execute(input), success(input))
	assert.equal(seen.length, 2)
	assert(seen.every(value => value === input))
})
it('projects child issues with ordered intersection provenance and respects traversal policy', () => {
	const seen: number[] = []
	const spy = (i: number) => v.transform((value) => {
		seen.push(i)
		return value
	})
	const branches = [
		spy(0)
			.object({ name: v.union([v.string(), v.literal('a')]) }),
		spy(1)
			.object({ age: v.number() }),
	] as const
	const input = { name: false, age: 'bad' }
	const expected = [
		{ path: ['name'], cause: { code: 'notText', payload: { value: false } }, provenance: [{ kind: 'intersection', branchIndex: 0 }, { kind: 'union', branchIndex: 0 }] },
		{ path: ['name'], cause: { code: 'notLiteral', payload: { value: false, expected: 'a' } }, provenance: [{ kind: 'intersection', branchIndex: 0 }, { kind: 'union', branchIndex: 1 }] },
		{ path: ['age'], cause: { code: 'notNumber', payload: { value: 'bad' } }, provenance: [{ kind: 'intersection', branchIndex: 1 }] },
	]
	assert.deepEqual(v.intersection(branches)
		.execute(input), failure(expected.slice(0, 2)))
	assert.deepEqual(seen, [0])
	seen.length = 0
	assert.deepEqual(v.intersection(branches, 'collect-all')
		.execute(input), failure(expected))
	assert.deepEqual(seen, [0, 1])
})
it('never merges partial outputs when a child fails, even collecting all', () => {
	const unexpected = { get field() {
		throw new Error('must not read')
	} }
	const p = v.intersection([constant(unexpected), constant({ field: 1 }), v.number()], 'collect-all')
	assert.deepEqual(p.execute('bad'), failure([{ path: [], cause: { code: 'notNumber', payload: { value: 'bad' } }, provenance: [{ kind: 'intersection', branchIndex: 2 }] }]))
})
it('projects merge conflicts into actual enclosing paths with source attribution', () => {
	const p = v.object({ wrapped: v.intersection([
		constant({ shared: { value: 1 } }),
		constant({ other: true }),
		constant({ shared: { value: 2 } }),
	], 'collect-all') })
	const result = p.execute({ wrapped: 0 })
	assert.deepEqual(result, failure([{ path: ['wrapped', 'shared', 'value'], cause: { code: 'conflictingOutputs', payload: { reason: 'differentValues', leftValue: 1, rightValue: 2, branchIndices: [0, 2] } } }]))
	assert(!result.ok && result.error[0].cause.code === 'conflictingOutputs')
	assert(Object.isFrozen(result.error[0].cause.payload.branchIndices))
})
it('snapshots branch configuration once and retains stable Definition roles', () => {
	const a = constant({ a: 1 })
	const b = constant({ b: 2 })
	const items: [typeof a, typeof b] = [a, b]
	let reads = 0
	Object.defineProperty(items, 0, { configurable: true, get() {
		reads++
		return a
	} })
	const step = intersection(items, 'collect-all')
	assert.equal(reads, 1)
	assert(Object.isFrozen(step.definition.params[0]))
	assert.notEqual(step.definition.params[0], items)
	assert.deepEqual(step.definition.children.map(child => child.role), ['0', '1'])
	Object.defineProperty(items, 0, { value: b })
	assert.deepEqual(step.run(success(null)), success({ a: 1, b: 2 }))
	assert.equal(reads, 1)
	assert.deepEqual(v.intersection([v.literal(42)])
		.execute(42), success(42))
})
it('rejects invalid configuration and unauthorized children', () => {
	const configure = intersection as (...args: unknown[]) => unknown
	const child = v.number()
	const sparse: unknown[] = []
	sparse.length = 1
	for (const args of [[], [[]], [sparse], [{ 0: child, length: 1 }], [[{}]], [[child], 'bad'], [[child], 'collect-all', 'extra'], [[createBuilder()
		.async()
		.input()]]])
		assert.throws(() => configure(...args), TypeError)
})
