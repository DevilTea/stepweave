/* eslint-disable no-extend-native, accessor-pairs -- Scoped inherited-setter regression fixtures restore the original descriptors before assertions. */
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { failure, success } from '../../../index'
import { string } from '../../../validation'
import { object } from './object'

it('object boundary', () => {
	assert.deepEqual(object({ name: string() })
		.run(success(null)), failure([{ path: [], cause: { code: 'notObject', payload: { value: null } } }]))
})

it('materializes normal own data properties without invoking inherited setters', () => {
	const key = Symbol('inherited setter')
	let writes = 0
	let reads = 0
	const validator = object({ [key]: string(), ['__proto__']: string() })
	const input = Object.create(null, {
		[key]: { get() {
			reads++
			return 'value'
		} },
		['__proto__']: { value: 'safe' },
	})
	Object.defineProperty(Object.prototype, key, { configurable: true, set() {
		writes++
	} })
	try {
		const result = validator.run(success(input))
		assert(result.ok)
		assert.equal(Object.getPrototypeOf(result.value), Object.prototype)
		assert.equal(reads, 1)
		assert.equal(writes, 0)
		assert.deepEqual(Object.getOwnPropertyDescriptor(result.value, key), { value: 'value', writable: true, configurable: true, enumerable: true })
		assert.deepEqual(Object.getOwnPropertyDescriptor(result.value, '__proto__'), { value: 'safe', writable: true, configurable: true, enumerable: true })
	}
	finally {
		Reflect.deleteProperty(Object.prototype, key)
	}
})

it('retains live own-key checks and ordered single getter reads in both policies', () => {
	const shape = { first: string(), later: string(), end: string() }
	for (const policy of ['fail-fast', 'collect-all'] as const) {
		const seen: string[] = []
		const value = {
			get first() {
				seen.push('first')
				Reflect.deleteProperty(this, 'later')
				return 'ok'
			},
			later: 'removed',
			get end() {
				seen.push('end')
				return 1
			},
		}
		const result = object(shape, policy)
			.run(success(value))
		const missing = { path: ['later'], cause: { code: 'missingKey', payload: { key: 'later' } } }
		assert.deepEqual(result, failure(policy === 'fail-fast' ? [missing] : [missing, { path: ['end'], cause: { code: 'notText', payload: { value: 1 } } }]))
		assert.deepEqual(seen, policy === 'fail-fast' ? ['first'] : ['first', 'end'])
	}
})

it('does not invoke a numeric inherited setter while staging declared fields', () => {
	const schema = object({ 0: string(), name: string() })
	const input = { 0: 'zero', name: 'Ada' }
	let writes = 0
	let result
	const original = Object.getOwnPropertyDescriptor(Object.prototype, '0')
	Object.defineProperty(Object.prototype, '0', { configurable: true, set() {
		writes++
	} })
	try {
		result = schema.run(success(input))
	}
	finally {
		if (original)
			Object.defineProperty(Object.prototype, '0', original)
		else
			Reflect.deleteProperty(Object.prototype, '0')
	}
	assert.deepEqual(result, success(input))
	assert.equal(writes, 0)
})

it('keeps declared output storage private across reentry and subsequent calls', () => {
	const schema = object({ name: string(), tail: string() })
	let inner: unknown
	const outer = schema.run(success({
		name: 'outside',
		get tail() {
			inner = schema.run(success({ name: 'inside', tail: 'inner' }))
			return 'outer'
		},
	}))
	assert.deepEqual(inner, success({ name: 'inside', tail: 'inner' }))
	assert.deepEqual(outer, success({ name: 'outside', tail: 'outer' }))
	const next = schema.run(success({ name: 'new', tail: 'next' }))
	assert.deepEqual(next, success({ name: 'new', tail: 'next' }))
	assert.deepEqual(outer, success({ name: 'outside', tail: 'outer' }))
	assert(outer.ok && next.ok && outer.value !== next.value)
})
