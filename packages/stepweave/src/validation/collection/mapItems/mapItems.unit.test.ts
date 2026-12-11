import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, success } from '../../../index'
import { mapItems } from './mapItems'

it('maps sparse arrays and snapshots Set options and membership', () => {
	const v = createBuilder({ mapItems })
	const a: number[] = []
	a.length = 3
	a[2] = 2
	const result = v.input<number[]>()
		.mapItems((item, index, source) => {
			assert.equal(source, a)
			return item + index
		})
		.execute(a)
	assert(result.ok)
	assert.equal(Object.hasOwn(result.value, 0), false)
	assert.equal(result.value[2], 4)
	const source = new Set([1, 2])
	const options: { onDuplicate: 'dedupe' | 'reject' } = { onDuplicate: 'dedupe' }
	const mapper = (item: number, index: number, receiver: Set<number>) => {
		if (index === 0)
			receiver.add(3)
		return item % 1
	}
	const p = v.input<Set<number>>()
		.mapItems(mapper, options)
	options.onDuplicate = 'reject'
	assert.deepEqual(p.execute(source), success(new Set([0])))
	assert.equal(p.definition.steps[0]?.params[0], mapper)
	assert.deepEqual(p.definition.steps[0]?.params[1], { onDuplicate: 'dedupe' })
	assert(Object.isFrozen(p.definition.steps[0]?.params[1]))
})
it('reports exact collision, SameValueZero and configuration boundaries', () => {
	const v = createBuilder({ mapItems })
	const source = new Set(['a', 'b'])
	for (const mapped of [NaN, 0, {}]) {
		const result = v.input<Set<string>>()
			.mapItems(() => mapped)
			.execute(source)
		assert.deepEqual(result, { ok: false, error: [{ path: [1], cause: { code: 'duplicateTransformedItem', payload: { value: source, firstItem: 'a', item: 'b', transformedItem: mapped, firstIndex: 0, index: 1 } } }] })
	}
	const bad = mapItems as (...args: unknown[]) => ReturnType<typeof mapItems>
	for (const args of [[], [null], [() => 0, null], [() => 0, { onDuplicate: 'bad' }], [() => 0, {}, {}]])assert.throws(() => bad(...args), TypeError)
	assert.throws(() => bad(() => 0, { onDuplicate: 'dedupe' })
		.run(success([1])), TypeError)
	const e = new Error('mapper')
	assert.throws(() => v.input<number[]>()
		.mapItems(() => { throw e })
		.execute([1]), err => err === e)
	const r = v.input<number[]>()
		.mapItems(async n => n + 1)
		.execute([1])
	assert(r.ok && r.value[0] instanceof Promise)
})
