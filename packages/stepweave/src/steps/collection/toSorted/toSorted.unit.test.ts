import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, success } from '../../../index'
import { toSorted } from './toSorted'

it('matches native sorting and fallback, including sparse arrays and overridden iterators', () => {
	const proto = Array.prototype
	const descriptor = Object.getOwnPropertyDescriptor(proto, 'toSorted')!
	const native = descriptor.value as (this: readonly (number | undefined)[], compare?: (a: number | undefined, b: number | undefined) => number) => (number | undefined)[]
	const source: (number | undefined)[] = []
	source.length = 5
	source[1] = 3
	source[3] = 1
	source[4] = undefined
	source[Symbol.iterator] = () => [99].values()
	const v = createBuilder({ toSorted })
	const compare = (a: number | undefined, b: number | undefined) => (a ?? 0) - (b ?? 0)
	const pipeline = v.input<readonly (number | undefined)[]>()
		.toSorted(compare)
	const expected = native.call(source, compare)
	assert.deepEqual(pipeline.execute(source), success(expected))
	try {
		Reflect.deleteProperty(proto, 'toSorted')
		assert.deepEqual(pipeline.execute(source), success(expected))
		let seed = 12345
		const next = () => {
			seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
			return seed
		}
		for (let run = 0; run < 3000; run++) {
			const a: (number | undefined)[] = []
			a.length = next() % 20
			for (let i = 0; i < a.length; i++) {
				if (next() % 4 !== 0)
					a[i] = [undefined, NaN, Infinity, -Infinity, -0, 0, next() % 30][next() % 7]
			}
			for (const c of [undefined, compare, (x: number | undefined, y: number | undefined) => compare(y, x)]) {
				assert.deepEqual(v.input<readonly (number | undefined)[]>()
					.toSorted(c)
					.execute(a), success(native.call(a, c)))
			}
		}
	}
	finally { Object.defineProperty(proto, 'toSorted', descriptor) }
	assert.equal(Object.hasOwn(source, 0), false)
	const bad = toSorted as (...args: unknown[]) => ReturnType<typeof toSorted>
	assert.throws(() => bad(null), TypeError)
	assert.throws(() => bad(() => 0, {}), TypeError)
	assert.throws(() => bad(() => false)
		.run(success([2, 1])), TypeError)
})
