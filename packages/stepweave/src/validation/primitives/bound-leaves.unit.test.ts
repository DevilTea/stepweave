import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../index'
import { getDirectRuntime } from '../../internal/core'
import { bigint, boolean, never, object, symbol, unknown } from '../../validation'

it('closed primitive leaves run directly and keep their Results inside an object', () => {
	for (const factory of [bigint, boolean, never, symbol, unknown])
		assert.equal(typeof getDirectRuntime(factory().definition), 'function', factory().definition.operation)
	const incoming = failure([{ path: [], cause: { code: 'earlier' } }])
	for (const factory of [bigint, never, symbol, unknown]) {
		assert.equal(factory()
			.run(incoming as never), incoming)
	}
	const v = createBuilder({ bigint, never, object, symbol, unknown })
	const sym = Symbol('s')
	const marker = {}
	const shape = { b: v.bigint(), s: v.symbol(), u: v.unknown() }
	assert.deepEqual(v.object(shape)
		.execute({ b: 1n, s: sym, u: marker }), success({ b: 1n, s: sym, u: marker }))
	assert.equal((v.object(shape)
		.execute({ b: 1n, s: sym, u: marker }) as { value: { u: unknown } }).value.u, marker)
	assert.deepEqual(v.object({ ...shape, n: v.never() }, 'collect-all')
		.execute({ b: 1, s: 's', u: undefined, n: 0 }), failure([
		{ path: ['b'], cause: { code: 'notBigint', payload: { value: 1 } } },
		{ path: ['s'], cause: { code: 'notSymbol', payload: { value: 's' } } },
		{ path: ['n'], cause: { code: 'neverAccepted', payload: { value: 0 } } },
	]))
	assert.deepEqual(v.object({ n: v.never(), b: v.bigint() })
		.execute({ n: 0, b: 1 }), failure([{ path: ['n'], cause: { code: 'neverAccepted', payload: { value: 0 } } }]))
})
