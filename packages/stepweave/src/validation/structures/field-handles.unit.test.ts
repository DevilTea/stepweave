import type { ErrorOf } from '../../index'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../index'
import { recursive } from '../../steps'
import { array, looseObject, number, object, strictObject, string, unknown } from '../../validation'
import { createFieldHandleList } from './object-fields'

interface Node { kids: Node[], tag: string }
const b = createBuilder({ array, object, string, unknown })
const _local = b.object({ kids: b.array(b.unknown(), 'collect-all'), tag: b.string() }, 'collect-all')
type NodeError = ErrorOf<typeof _local>

it('keeps one field handle list per handle record, in key order', () => {
	const sym = Symbol('s')
	const handles = createFieldHandleList(['b', sym, 'a'])
	const a = () => success('a')
	const b = () => success('b')
	const s = () => success('s')
	const first = Object.freeze({ a, b, [sym]: s })
	const list = handles(first)
	assert.deepEqual(list, [b, s, a])
	assert.equal(handles(first), list)
	const second = Object.freeze({ a: b, b: a, [sym]: s })
	const next = handles(second)
	assert.notEqual(next, list)
	assert.deepEqual(next, [a, s, b])
	assert.deepEqual(list, [b, s, a])
	assert.equal(handles(first), handles(first))
})

it('keeps each field on its own handle while nested calls of the same object run', () => {
	for (const shape of [object, strictObject, looseObject] as unknown as (typeof object)[]) {
		const v = createBuilder({ recursive, array, object: shape, string, number, unknown })
		const tree = v.recursive<Node, NodeError>(self => v.object({ kids: v.array(self, 'collect-all'), tag: v.string() }, 'collect-all'))
		const input: Node = { kids: [{ kids: [{ kids: [], tag: 'c' }], tag: 'b' }, { kids: [], tag: 'd' }], tag: 'a' }
		assert.deepEqual(tree.execute(input), success(input), shape.name)
		const bad = { kids: [{ kids: [{ kids: [], tag: 1 }], tag: 2 }], tag: 3 }
		assert.deepEqual(tree.execute(bad), failure([
			{ path: ['kids', 0, 'kids', 0, 'tag'], cause: { code: 'notText', payload: { value: 1 } } },
			{ path: ['kids', 0, 'tag'], cause: { code: 'notText', payload: { value: 2 } } },
			{ path: ['tag'], cause: { code: 'notText', payload: { value: 3 } } },
		]), shape.name)
		const flat = v.object({ x: v.string(), y: v.number() }, 'collect-all')
		assert.deepEqual(flat.execute({ x: 'x', y: 1 }), success({ x: 'x', y: 1 }))
		assert.deepEqual(tree.execute(input), success(input))
		assert.deepEqual(flat.execute({ x: 1, y: 'y' }), failure([
			{ path: ['x'], cause: { code: 'notText', payload: { value: 1 } } },
			{ path: ['y'], cause: { code: 'notNumber', payload: { value: 'y' } } },
		]))
	}
})
