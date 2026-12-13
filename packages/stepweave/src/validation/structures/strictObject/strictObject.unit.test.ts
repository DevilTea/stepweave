import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { literal, number, object, string } from '../../../validation'
import { strictObject } from './strictObject'

const v = createBuilder({ strictObject, object, string, number })
it('rejects all undeclared own keys before reading declared values in fail-fast mode', () => {
	const sym = Symbol('extra')
	let reads = 0
	const input = Object.defineProperties({ extra: 1 }, {
		name: { get() {
			reads++
			return 'Ada'
		} },
		hidden: { value: 2 },
		[sym]: { value: 3 },
	})
	const schema = v.strictObject({ name: v.string() })
	const r = schema.execute(input)
	assert.deepEqual(r, failure([{ path: [], cause: { code: 'unexpectedKeys', payload: { keys: ['extra', 'hidden', sym], expectedKeys: ['name'] } } }]))
	assert.equal(reads, 0)
	assert(!r.ok && r.error[0].cause.code === 'unexpectedKeys')
	assert(Object.isFrozen(r.error[0].cause.payload.keys))
	assert(Object.isFrozen(r.error[0].cause.payload.expectedKeys))
	assert.equal(schema.execute(null).ok, false)
	assert.equal(schema.execute([]).ok, false)
	assert.deepEqual(schema.execute(Object.create({ inherited: 1 }, { name: { value: 'Ada' } })), success({ name: 'Ada' }))
	assert.deepEqual(schema.execute(Object.create({ name: 'Ada' })), failure([{ path: ['name'], cause: { code: 'missingKey', payload: { key: 'name' } } }]))
})
it('collects unexpected keys first, then missing and nested child failures', () => {
	const schema = v.object({ profile: v.strictObject({ name: v.string(), age: v.number() }, 'collect-all') })
	const r = schema.execute({ profile: { age: 'bad', extra: true } })
	assert.deepEqual(r, failure([
		{ path: ['profile'], cause: { code: 'unexpectedKeys', payload: { keys: ['extra'], expectedKeys: ['name', 'age'] } } },
		{ path: ['profile', 'name'], cause: { code: 'missingKey', payload: { key: 'name' } } },
		{ path: ['profile', 'age'], cause: { code: 'notNumber', payload: { value: 'bad' } } },
	]))
})
it('uses own-key snapshots, canonical numeric keys and safe declared keys', () => {
	const sym = Symbol('declared')
	const shape = { 2: string(), [sym]: literal(undefined), ['__proto__']: string() }
	const schema = strictObject(shape)
	Object.defineProperty(shape, 'later', { value: string() })
	const input = Object.create(null, { 2: { value: 'two' }, [sym]: { value: undefined }, ['__proto__']: { value: 'safe' } })
	const r = schema.run(success(input))
	assert(r.ok)
	assert.equal(Object.getPrototypeOf(r.value), Object.prototype)
	assert.deepEqual(Reflect.ownKeys(r.value), ['2', '__proto__', sym])
	assert.equal(Object.getOwnPropertyDescriptor(r.value, '__proto__')?.value, 'safe')
	assert.equal(r.value[sym], undefined)
	assert.equal(schema.run(success({ 2: 'two', ['__proto__']: 'safe' })).ok, false)
	assert.deepEqual(schema.run(success({ ...r.value, later: 'bad' })), failure([{ path: [], cause: { code: 'unexpectedKeys', payload: { keys: ['later'], expectedKeys: ['2', '__proto__', sym] } } }]))
})
it('lists own keys through a Proxy with two ownKeys trap calls, including symbols and non-enumerable keys', () => {
	const sym = Symbol('extra')
	const target = Object.defineProperties({ name: 'Ada' }, { hidden: { value: 2 }, [sym]: { value: 3 } })
	let ownKeysCalls = 0
	const proxy = new Proxy(target, {
		ownKeys(t) {
			ownKeysCalls++
			return Reflect.ownKeys(t)
		},
	})
	const r = v.strictObject({ name: v.string() }, 'collect-all')
		.execute(proxy)
	// Names and symbols are listed separately (Round 48), so the trap runs twice.
	assert.equal(ownKeysCalls, 2)
	assert.deepEqual(r, failure([{ path: [], cause: { code: 'unexpectedKeys', payload: { keys: ['hidden', sym], expectedKeys: ['name'] } } }]))
	ownKeysCalls = 0
	assert.deepEqual(v.strictObject({ name: v.string() })
		.execute(new Proxy({ name: 'Ada' }, { ownKeys(t) {
			ownKeysCalls++
			return Reflect.ownKeys(t)
		} })), success({ name: 'Ada' }))
	assert.equal(ownKeysCalls, 2)
})
it('reports undeclared keys in own-key order: integer keys, strings, then symbols', () => {
	const sym = Symbol('late')
	const input = { b: 1, [sym]: 1, 10: 1, name: 'Ada', 2: 1, a: 1 }
	assert.deepEqual(v.strictObject({ name: v.string() }, 'collect-all')
		.execute(input), failure([{ path: [], cause: { code: 'unexpectedKeys', payload: { keys: ['2', '10', 'b', 'a', sym], expectedKeys: ['name'] } } }]))
	assert.deepEqual(v.strictObject({ name: v.string() })
		.execute({ name: 'Ada' }), success({ name: 'Ada' }))
})
