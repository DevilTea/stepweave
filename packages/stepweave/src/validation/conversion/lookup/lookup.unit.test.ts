/* eslint-disable style/newline-per-chained-call -- Keep type assertions on their diagnostic line. */
import type { ErrorOf, Output, Own } from '../../../index'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { string } from '../../primitives/string/string'
import { object } from '../../structures/object/object'
import { lookup } from './lookup'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T

it('looks up every primitive using Object.is equality, including undefined outputs', () => {
	const symbol = Symbol('key')
	const other = Symbol('key')
	const rows = [[0, 'zero'], [-0, 'negative zero'], [NaN, 1n], ['0', false], [undefined, undefined], [null, symbol], [true, NaN], [1n, -0], [symbol, other]] as const
	const step = lookup(...rows)
	for (const [value, expected] of rows) {
		assert.deepEqual(step.run(success(value)), success(expected))
	}
	for (const value of [other, false, {}, [], new Object(0)]) {
		const r = step.run(success(value))
		assert.deepEqual(r, failure([{ path: [], cause: { code: 'unmappedValue', payload: { value, expectedValues: rows.map(row => row[0]) } } }]))
	}
	assert.deepEqual(lookup(['a', true], ['b', true]).run(success('b')), success(true))
})

it('copies dense pairs and uses the same frozen snapshots for runtime and definition', () => {
	const row: [string, number] = ['before', 1]
	let reads = 0
	Object.defineProperty(row, 1, { configurable: true, get() {
		reads++
		return 1
	} })
	const step = lookup(row)
	assert.equal(reads, 1)
	assert.equal(Object.isFrozen(row), false)
	assert.notEqual(step.definition.params[0], row)
	assert(Object.isFrozen(step.definition.params))
	assert(Object.isFrozen(step.definition.params[0]))
	row[0] = 'after'
	Object.defineProperty(row, 1, { value: 2 })
	assert.deepEqual(step.definition.params, [['before', 1]])
	assert.deepEqual(step.run(success('before')), success(1))
	const r = step.run(success('after'))
	assert(!r.ok)
	assert.deepEqual(r.error[0].cause.payload.expectedValues, ['before'])
	assert(Object.isFrozen(r.error[0].cause.payload.expectedValues))
	assert.equal(reads, 1)
})

it('rejects empty, duplicate, malformed and nonprimitive configurations', () => {
	assert.throws(() => lookup(['a', 1], ['a', 1]), TypeError)
	assert.throws(() => lookup([NaN, 1], [NaN, 2]), TypeError)
	const a = Symbol('a')
	assert.throws(() => lookup([a, 'first'], [a, 'second']), TypeError)
	const sparse: unknown[] = []
	sparse.length = 2
	const invalid = lookup as (...args: unknown[]) => unknown
	for (const args of [[], [null], [{}], [['a']], [['a', 1, 2]], [[{}, 1]], [['a', {}]], [[() => 0, 1]], [sparse]])
		assert.throws(() => invalid(...args), TypeError)
})

it('infers contextual output and failure, composes with structural validation and recovery', () => {
	const v = createBuilder({ lookup, string, object })
	const root = v.lookup(['Y', true], ['N', false], ['missing', undefined])
	const only = v.input<'Y'>().lookup(['Y', true], ['N', false])
	const broad = v.string().lookup(['Y', true], [1, 42])
	const impossible = v.input<'Z'>().lookup(['Y', true], ['N', false])
	const numeric = v.input<0>().lookup([0, 'positive'], [-0, 'negative'])
	const nested = v.object({ enabled: root })
	type _Root = Check<Eq<Output<typeof root>, boolean | undefined>>
	type _Only = Check<Eq<Output<typeof only>, true>>
	type _Broad = Check<Eq<Output<typeof broad>, true>>
	type _Impossible = Check<Eq<Output<typeof impossible>, never>>
	type _Numeric = Check<Eq<Output<typeof numeric>, 'positive' | 'negative'>>
	type _Nested = Check<Eq<Output<typeof nested>, { enabled: boolean | undefined }>>
	type _Failure = Check<Eq<ErrorOf<typeof only>[number]['cause'], Own<{ unmappedValue: { value: 'Y', expectedValues: readonly ('Y' | 'N')[] } }>>>
	assert.deepEqual(only.execute('Y'), success(true))
	assert.deepEqual(broad.execute('Y'), success(true))
	assert.deepEqual(numeric.execute(-0), success('negative'))
	assert.equal(impossible.execute('Z').ok, false)
	assert.deepEqual(nested.execute({ enabled: 'missing' }), success({ enabled: undefined }))
	assert.deepEqual(nested.execute({ enabled: 'invalid' }), failure([{ path: ['enabled'], cause: { code: 'unmappedValue', payload: { value: 'invalid', expectedValues: ['Y', 'N', 'missing'] } } }]))
	assert.deepEqual(root.recover(() => false).execute('invalid'), success(false))
	if (false) {
		// @ts-expect-error nonempty
		v.lookup()
		// @ts-expect-error primitive keys
		v.lookup([{}, 1])
		// @ts-expect-error primitive outputs
		v.lookup(['a', {}])
		// @ts-expect-error exact pair
		v.lookup(['a'])
	}
})
