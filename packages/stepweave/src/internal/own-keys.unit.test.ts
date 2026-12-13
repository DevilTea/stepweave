import assert from 'node:assert/strict'
import { it } from 'vitest'
import { object, strictObject, string } from '../validation'
import { ownKeysOfCopy } from './own-keys'

it('lists the own keys of an ordinary object in Reflect.ownKeys order', () => {
	const a = Symbol('a')
	const b = Symbol('b')
	const hidden = Object.defineProperty({ z: 1 }, 'h', { value: 2, enumerable: false })
	const nullProto = Object.assign(Object.create(null) as object, { y: 1, 2: 2 })
	const cases: object[] = [
		{},
		{ 'b': 1, '10': 2, 'a': 3, '1': 4, [a]: 5, ['__proto__']: 6, [b]: 7, '-1': 8 },
		Object.freeze({ [b]: 1, [a]: 2 }),
		{ ...{ x: 1, [a]: 2, 3: 3 } },
		hidden,
		nullProto,
	]
	for (const value of cases)
		assert.deepEqual(ownKeysOfCopy(value), Reflect.ownKeys(value))
})

it('keeps declared field order for numeric, __proto__ and symbol keys', () => {
	const s = Symbol('s')
	const shape = { b: string(), 2: string(), ['__proto__']: string(), [s]: string(), 1: string() }
	const input = { b: 'b', 2: 'two', ['__proto__']: 'p', [s]: 'sym', 1: 'one' }
	for (const step of [object(shape, 'collect-all'), strictObject(shape, 'collect-all')]) {
		const result = step.run({ ok: true, value: input })
		assert.ok(result.ok)
		assert.deepEqual(Reflect.ownKeys(result.value as object), ['1', '2', 'b', '__proto__', s])
		assert.deepEqual(step.definition.children.map(child => child.role), ['1', '2', 'b', '__proto__', s])
	}
})
