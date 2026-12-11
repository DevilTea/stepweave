import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, success } from '../../../index'
import { mapKeys } from './mapKeys'

it('maps keys with snapshot traversal, original receiver and exact collision path', () => {
	const v = createBuilder({ mapKeys })
	const source = new Map([['a', 1], ['b', 2]])
	assert.deepEqual(v.input<Map<string, number>>()
		.mapKeys((key, value, index, receiver) => {
			assert.equal(receiver, source)
			if (index === 0)
				receiver.set('c', 3)
			return key + value + index
		})
		.execute(source), success(new Map([['a10', 1], ['b21', 2]])))
	const collision = new Map([['a', 1], ['b', 2]])
	assert.deepEqual(v.input<Map<string, number>>()
		.mapKeys(() => NaN)
		.execute(collision), { ok: false, error: [{ path: [1, 'key'], cause: { code: 'duplicateTransformedKey', payload: { value: collision, firstKey: 'a', key: 'b', transformedKey: NaN, firstIndex: 0, index: 1 } } }] })
	const bad = mapKeys as (...args: unknown[]) => unknown
	assert.throws(() => bad(null), TypeError)
	assert.throws(() => bad(() => 0, {}), TypeError)
})

it('retains the first key read before subsequent callbacks mutate a custom iterator entry', () => {
	const v = createBuilder({ mapKeys })
	const source = new Map([['a', 1], ['b', 2]])
	const first: [string, number] = ['a', 1]
	Object.defineProperty(source, Symbol.iterator, { * value() {
		yield first
		yield ['b', 2]
	} })
	const r = v.input<Map<string, number>>()
		.mapKeys((_key, _value, index) => {
			if (index === 1)
				first[0] = 'mutated'
			return 0
		})
		.execute(source)
	assert.deepEqual(r, { ok: false, error: [{ path: [1, 'key'], cause: { code: 'duplicateTransformedKey', payload: { value: source, firstKey: 'a', key: 'b', transformedKey: 0, firstIndex: 0, index: 1 } } }] })
})
