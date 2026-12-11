import type { Marker } from './shared'
import assert from 'node:assert/strict'
import fc from 'fast-check'
import { it } from 'vitest'
import { failure, success } from '../../index'
import { claim, claimIndex, pair } from './shared'

it('claim keeps the earliest source across arbitrary repeated keys', () => {
	fc.assert(fc.property(fc.array(fc.integer({ min: -5, max: 5 }), { maxLength: 100 }), (keys) => {
		const seen = new Map<number, number>()
		const markers = new Map<number, Marker<number>>()
		for (const [index, key] of keys.entries()) {
			const first = keys.indexOf(key)
			assert.deepEqual(claimIndex(seen, key, index), first === index ? undefined : first)
			assert.deepEqual(claim(markers, key, index, index), first === index ? undefined : { source: first, index: first })
		}
		assert.equal(seen.size, new Set(keys).size)
	}), { seed: 20261210, numRuns: 200 })
})

it('pair preserves order and every combination of key and value outcomes', () => {
	const kError = { path: ['key'], cause: 'k' }
	const vError = { path: ['value'], cause: 'v' }
	for (const policy of ['fail-fast', 'collect-all'] as const) {
		for (const keyOk of [false, true]) {
			for (const valueOk of [false, true]) {
				const calls: string[] = []
				const r = pair(() => {
					calls.push('key')
					return keyOk ? success(1) : failure([kError] as const)
				}, () => {
					calls.push('value')
					return valueOk ? success('result') : failure([vError] as const)
				}, policy)
				const skipValue = !keyOk && policy === 'fail-fast'
				assert.deepEqual(calls, skipValue ? ['key'] : ['key', 'value'])
				const errors = [...(keyOk ? [] : [kError]), ...(valueOk || skipValue ? [] : [vError])]
				assert.deepEqual(r, errors.length ? failure(errors) : success([1, 'result']))
			}
		}
	}
})
