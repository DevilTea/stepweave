import type { ErrorOf, Output, Own } from '../../../index'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { object } from '../../structures/object/object'
import { stringifyJSON } from './stringifyJSON'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T

it('retains native omission, null coercion, toJSON and raw JSON semantics', () => {
	const sparse: unknown[] = []
	sparse.length = 1
	const values: unknown[] = [null, false, -0, NaN, Infinity, 'abc', { a: undefined, b: 1 }, [undefined, NaN, Symbol('x')], sparse, new Map([['x', 1]]), new Set([1]), new Date(0), { toJSON: () => 4 }, { rawJSON: '123' }]
	const native = JSON as typeof JSON & { rawJSON?: (text: string) => unknown }
	if (native.rawJSON)
		values.push({ id: native.rawJSON('9007199254740993') })
	for (const value of values) {
		assert.deepEqual(stringifyJSON()
			.run(success(value)), success(JSON.stringify(value)))
	}
	let reads = 0
	const value = { get a() {
		reads++
		return 1
	} }
	assert.deepEqual(stringifyJSON()
		.run(success(value)), success('{"a":1}'))
	assert.equal(reads, 1)
})

it('distinguishes undefined output from a thrown error and preserves thrown values', () => {
	for (const value of [undefined, Symbol('s'), () => 0, { toJSON: () => undefined }]) {
		assert.deepEqual(stringifyJSON()
			.run(success(value)), failure([{ path: [], cause: { code: 'unserializable', payload: { value } } }]))
	}
	const circular: { self?: unknown } = {}
	circular.self = circular
	for (const value of [1n, circular]) {
		const r = stringifyJSON()
			.run(success(value))
		assert(!r.ok)
		assert.equal(r.error[0].cause.code, 'serializationFailed')
		assert.equal(r.error[0].cause.payload.value, value)
		if (r.error[0].cause.code === 'serializationFailed')
			assert(r.error[0].cause.payload.error instanceof TypeError)
	}
	const thrown = Symbol('thrown')
	const value = { get a() {
		throw thrown
	} }
	assert.deepEqual(stringifyJSON()
		.run(success(value)), failure([{ path: [], cause: { code: 'serializationFailed', payload: { value, error: thrown } } }]))
})

it('projects errors and infers payload input types', () => {
	const v = createBuilder({ stringifyJSON, object })
	const _p = v.input<1n>()
		.stringifyJSON()
	type _Output = Check<Eq<Output<typeof _p>, string>>
	type _Error = Check<Eq<ErrorOf<typeof _p>[number]['cause'], Own<{ unserializable: { value: 1n }, serializationFailed: { value: 1n, error: unknown } }>>>
	const nested = v.object({ payload: v.stringifyJSON() })
	assert.deepEqual(nested.execute({ payload: undefined }), failure([{ path: ['payload'], cause: { code: 'unserializable', payload: { value: undefined } } }]))
	assert.deepEqual(stringifyJSON().definition.failures, ['unserializable', 'serializationFailed'])
})
