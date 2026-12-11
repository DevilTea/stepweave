import type { ErrorOf, Output } from 'stepweave'
import { createBuilder } from 'stepweave'
import { filter, mapValues, toSorted } from 'stepweave/steps'
import { array, mapItems, mapKeys, number, set } from 'stepweave/validation'

// No Node ambient types are available in the strict packed consumer.
function ensure(condition: unknown): asserts condition {
	if (!condition)
		throw new Error('callback collection assertion failed')
}
const normalize = (value: unknown): string => JSON.stringify(value, (_, item) => item instanceof Map ? { map: [...item] } : item instanceof Set ? { set: [...item] } : item)
const assert: { (condition: unknown): asserts condition, deepEqual: (actual: unknown, expected: unknown) => void, equal: (actual: unknown, expected: unknown) => void, throws: (fn: () => unknown, predicate: (e: unknown) => boolean) => void } = Object.assign(ensure, {
	deepEqual(actual: unknown, expected: unknown) { ensure(normalize(actual) === normalize(expected)) },
	equal(actual: unknown, expected: unknown) { ensure(Object.is(actual, expected)) },
	throws(fn: () => unknown, predicate: (e: unknown) => boolean) {
		try {
			fn()
		}
		catch (e) {
			ensure(predicate(e))
			return
		}
		throw new Error('Expected callback exception')
	},
})
type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ array, number, set, filter, mapItems })
const filtered = v.input<readonly (number | string)[]>()
	.filter(item => typeof item === 'number')
type _Filter = Check<Eq<Output<typeof filtered>, number[]>>
const filteredSet = v.input<ReadonlySet<number | string>>()
	.filter(item => typeof item === 'string')
type _FilterSet = Check<Eq<Output<typeof filteredSet>, Set<string>>>
const _ordinary = v.input<number[]>()
	.filter((item, index, source) => item > index && source.length > 0)
type _Ordinary = Check<Eq<Output<typeof _ordinary>, number[]>>
const mapped = v.array(v.number())
	.mapItems((item, index, source) => item.toFixed(index + source.length))
type _Mapped = Check<Eq<Output<typeof mapped>, string[]>>
const _arrayMap = v.input<number[]>()
	.mapItems(item => String(item))
type _ArrayNoError = Check<Eq<ErrorOf<typeof _arrayMap>, never>>
const setMap = v.input<ReadonlySet<number>>()
	.mapItems(item => String(item))
type _SetMap = Check<Eq<Output<typeof setMap>, Set<string>>>
type _SetItem = Check<Eq<ErrorOf<typeof setMap>[number]['cause']['payload']['item'], number>>
type _SetError = Check<Eq<ErrorOf<typeof setMap>[number]['cause']['payload']['transformedItem'], string>>
const dedupe = v.input<ReadonlySet<number>>()
	.mapItems(() => 0, { onDuplicate: 'dedupe' })
type _DedupeError = Check<Eq<ErrorOf<typeof dedupe>, never>>
const _mixed = v.input<number[] | ReadonlySet<number>>()
	.mapItems(item => String(item))
type _Mixed = Check<Eq<Output<typeof _mixed>, string[] | Set<string>>>
const policy: { onDuplicate: 'reject' | 'dedupe' } = { onDuplicate: Math.random() > 0.5 ? 'reject' : 'dedupe' }
const _dynamic = v.input<ReadonlySet<number>>()
	.mapItems(() => 0, policy)
type _DynamicError = Check<Eq<ErrorOf<typeof _dynamic>[number]['cause']['code'], 'duplicateTransformedItem'>>
if (false) {
	v.input<number[] & ReadonlySet<number>>()
		// @ts-expect-error array-first runtime dispatch prevents Set options on structurally intersected types
		.mapItems(item => item, { onDuplicate: 'dedupe' })
	v.input<number[]>()
		// @ts-expect-error only sets support dedupe
		.mapItems(item => item, { onDuplicate: 'dedupe' })
	v.input<number[] | ReadonlySet<number>>()
		// @ts-expect-error union could be array
		.mapItems(item => item, { onDuplicate: 'dedupe' })
	v.input<number[]>()
		// @ts-expect-error promise predicate is not boolean
		.filter(async item => item > 0)
	v.input<string>()
		// @ts-expect-error incompatible receiver
		.mapItems(item => item)
}
assert.deepEqual(filtered.execute([1, 'x', 2]), { ok: true, value: [1, 2] })
assert.deepEqual(filteredSet.execute(new Set([1, 'x'])), { ok: true, value: new Set(['x']) })
assert.deepEqual(mapped.execute([1, 2]), { ok: true, value: ['1.00', '2.000'] })
assert.deepEqual(dedupe.execute(new Set([1, 2])), { ok: true, value: new Set([0]) })
assert.deepEqual(setMap.execute(new Set([1, 2])), { ok: true, value: new Set(['1', '2']) })
const collision = v.input<ReadonlySet<number>>()
	.mapItems(() => 0)
	.execute(new Set([1, 2]))
assert(!collision.ok)
assert.equal(collision.error[0].cause.code, 'duplicateTransformedItem')
const direct = mapItems<number[], string>(item => String(item))
assert.deepEqual(direct.run({ ok: true, value: [1, 2] }), { ok: true, value: ['1', '2'] })

const v2 = v.register({ mapKeys, mapValues, toSorted })
const keyMapped = v2.input<ReadonlyMap<string, number>>()
	.mapKeys((key, value, index, source) => key.length + value + index + source.size)
type _MapKeys = Check<Eq<Output<typeof keyMapped>, Map<number, number>>>
type _MapKeyFailure = Check<Eq<ErrorOf<typeof keyMapped>[number]['cause']['payload']['transformedKey'], number>>
const valueMapped = v2.input<ReadonlyMap<string, number>>()
	.mapValues((value, key, index, source) => String(value) + key + index + source.size)
type _MapValues = Check<Eq<Output<typeof valueMapped>, Map<string, string>>>
type _MapValueFailure = Check<Eq<ErrorOf<typeof valueMapped>, never>>
const _unionMapped = v2.input<ReadonlyMap<string, number> | ReadonlyMap<boolean, bigint>>()
	.mapKeys(key => String(key))
type _MapUnion = Check<Eq<Output<typeof _unionMapped>, Map<string, number> | Map<string, bigint>>>
const sorted = v2.array(v2.number())
	.toSorted((a, b) => b - a)
type _Sorted = Check<Eq<Output<typeof sorted>, number[]>>
if (false) {
	v2.input<number[]>()
		// @ts-expect-error comparator must be synchronous number
		.toSorted(async (a, b) => a - b)
	v2.input<number[]>()
		// @ts-expect-error not a map
		.mapKeys(key => key)
	v2.input<ReadonlyMap<string, number>>()
		// @ts-expect-error no key overwrite policy
		.mapKeys(key => key, { onDuplicate: 'dedupe' })
}
assert.deepEqual(keyMapped.execute(new Map([['a', 1]])), { ok: true, value: new Map([[3, 1]]) })
assert.deepEqual(valueMapped.execute(new Map([['a', 1]])), { ok: true, value: new Map([['a', '1a01']]) })
const keyCollision = v2.input<ReadonlyMap<string, number>>()
	.mapKeys(() => NaN)
	.execute(new Map([['a', 1], ['b', 2]]))
assert(!keyCollision.ok)
assert.equal(keyCollision.error[0].cause.code, 'duplicateTransformedKey')
assert.deepEqual(sorted.execute([1, 3, 2]), { ok: true, value: [3, 2, 1] })
const sparse: number[] = []
sparse.length = 3
sparse[1] = 2
sparse[2] = 1
const sortedSparse = v2.input<number[]>()
	.toSorted()
	.execute(sparse)
assert.deepEqual(sortedSparse, { ok: true, value: [1, 2, undefined] })
const promiseMapped = v.input<number[]>()
	.mapItems(async item => item + 1)
type _PromiseValue = Check<Eq<Output<typeof promiseMapped>, Promise<number>[]>>
const syncPromises = promiseMapped.execute([1])
assert(syncPromises.ok && syncPromises.value[0] instanceof Promise)

// Snapshot membership before invoking a Set or Map callback. Mutations made
// by the callback itself remain visible to the callback's original receiver.
const mutableSet = new Set([1, 2])
const snapshotResult = v.input<Set<number>>()
	.mapItems((item, index, source) => {
		if (index === 0)
			source.add(3)
		return item * 2
	})
	.execute(mutableSet)
assert.deepEqual(snapshotResult, { ok: true, value: new Set([2, 4]) })
assert.deepEqual(mutableSet, new Set([1, 2, 3]))
const mutableMap = new Map([['a', 1], ['b', 2]])
const snapshotMapResult = v2.input<Map<string, number>>()
	.mapValues((value, key, index, source) => {
		if (index === 0)
			source.set('c', 3)
		return value * 2
	})
	.execute(mutableMap)
assert.deepEqual(snapshotMapResult, { ok: true, value: new Map([['a', 2], ['b', 4]]) })
const callbackError = new Error('callback')
assert.throws(() => v.input<number[]>()
	.mapItems(() => { throw callbackError })
	.execute([1]), e => e === callbackError)

const nestedSource = new Set([1, 2])
const nested = v.array(v.set(v.number())
	.mapItems(() => 0))
assert.deepEqual(nested.execute([nestedSource]), { ok: false, error: [{ path: [0, 1], cause: { code: 'duplicateTransformedItem', payload: { value: nestedSource, firstItem: 1, item: 2, transformedItem: 0, firstIndex: 0, index: 1 } } }] })
const aliased = createBuilder({ items: mapItems })
	.input<readonly number[]>()
	.items(item => String(item))
type _Alias = Check<Eq<Output<typeof aliased>, string[]>>
assert.deepEqual(aliased.execute([1]), { ok: true, value: ['1'] })
