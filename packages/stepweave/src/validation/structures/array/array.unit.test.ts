import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { number, string, union, unknown } from '../../../validation'
import { array } from './array'

it('array boundary', () => {
	assert.deepEqual(array(string())
		.run(success(null)), failure([{ path: [], cause: { code: 'notArray', payload: { value: null } } }]))
})

it('reads the initial number of indexed positions once, including holes and later mutations', () => {
	const v = createBuilder({ array, unknown })
	const input: unknown[] = ['first', 'second', 'third']
	const reads: number[] = []
	const callbacks: unknown[] = []
	const proxy = new Proxy(input, {
		get(target, key, receiver) {
			if (typeof key === 'string' && /^\d+$/.test(key))
				reads.push(Number(key))
			return Reflect.get(target, key, receiver)
		},
	})
	const child = v.unknown()
		.transform((value) => {
			callbacks.push(value)
			if (value === 'first') {
				delete input[1]
				input.push('ignored')
			}
			return value
		})
	const result = v.array(child)
		.execute(proxy)
	assert.deepEqual(result, success(['first', undefined, 'third']))
	assert.deepEqual(reads, [0, 1, 2])
	assert.deepEqual(callbacks, ['first', undefined, 'third'])
	assert(result.ok)
	assert.notEqual(result.value, input)
	assert(Object.hasOwn(result.value, 1))
})

it('collects ordered nested branch failures without skipping later successful children', () => {
	const v = createBuilder({ array, string, number, union })
	for (const policy of ['fail-fast', 'collect-all'] as const) {
		const executed: string[] = []
		const child = v.union([v.string()
			.transform((value) => {
				executed.push(value)
				return value
			}), v.number()])
		const r = v.array(child, policy)
			.execute([false, 'ok', null])
		const errors = [false, null].flatMap((value, i) => [
			{ path: [i * 2], cause: { code: 'notText', payload: { value } }, provenance: [{ kind: 'union', branchIndex: 0 }] },
			{ path: [i * 2], cause: { code: 'notNumber', payload: { value } }, provenance: [{ kind: 'union', branchIndex: 1 }] },
		])
		assert.deepEqual(r, failure(policy === 'fail-fast' ? errors.slice(0, 2) : errors))
		assert.deepEqual(executed, policy === 'fail-fast' ? [] : ['ok'])
	}
})
