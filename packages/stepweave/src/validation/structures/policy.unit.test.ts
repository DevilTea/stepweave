import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder } from '../../index'
import { array, intersection, looseObject, map, number, object, record, set, strictObject, string, tuple } from '../../validation'

it('rejects invalid collection policies before execution in direct and fluent factories', () => {
	const v = createBuilder({ array, intersection, looseObject, map, number, object, record, set, strictObject, string, tuple })
	for (const policy of ['invalid', null, false, 0, {}]) {
		const bad = policy as 'fail-fast'
		const child = v.number()
		const shape = { x: child }
		const pair = { key: v.string(), value: child }
		const factories = [
			() => array(child, bad),
			() => v.array(child, bad),
			() => map(pair, bad),
			() => v.map(pair, bad),
			() => record(pair, bad),
			() => v.record(pair, bad),
			() => object(shape, bad),
			() => v.object(shape, bad),
			() => strictObject(shape, bad),
			() => v.strictObject(shape, bad),
			() => looseObject(shape, bad),
			() => v.looseObject(shape, bad),
			() => tuple([child], bad),
			() => v.tuple([child], bad),
			() => intersection([child], bad),
			() => v.intersection([child], bad),
			() => set(child, { policy: bad }),
			() => v.set(child, { policy: bad }),
		]
		for (const configure of factories)
			assert.throws(configure, TypeError)
	}
})
