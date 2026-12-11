import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { trim } from '../../../steps'
import { number, string } from '../../../validation'
import { looseObject } from './looseObject'

const v = createBuilder({ looseObject, string, trim, number })
it('copies unknown own values once on the original receiver and preserves enumerability', () => {
	const sym = Symbol('extra')
	const nested = { count: 1 }
	let reads = 0
	class Input {
		#secret = 7
		name = ' Ada '
		method() { return 0 }
		get secret() { return this.#secret }
	}
	const input = new Input()
	Object.defineProperties(input, {
		hidden: { value: nested },
		[sym]: { value: 'symbol', enumerable: true },
		['__proto__']: { value: 'safe', enumerable: true },
		derived: { enumerable: true, get() {
			reads++
			return this.name.toUpperCase()
		} },
		secret: { get: Object.getOwnPropertyDescriptor(Input.prototype, 'secret')!.get! },
	})
	const result = v.looseObject({ name: v.string()
		.trim() })
		.execute(input)
	assert(result.ok)
	const out = result.value
	assert.equal(out.name, 'Ada')
	assert.equal(out.derived, ' ADA ')
	assert.equal(reads, 1)
	assert.equal(out.secret, 7)
	assert.equal(out.hidden, nested)
	assert.equal(out[sym], 'symbol')
	assert.equal(Object.getOwnPropertyDescriptor(out, '__proto__')?.value, 'safe')
	assert.equal(Object.getPrototypeOf(out), Object.prototype)
	assert.equal(Object.hasOwn(out, 'method'), false)
	assert.deepEqual(Object.getOwnPropertyDescriptor(out, 'hidden'), { value: nested, enumerable: false, writable: true, configurable: true })
	assert.deepEqual(Object.getOwnPropertyDescriptor(out, 'derived'), { value: ' ADA ', enumerable: true, writable: true, configurable: true })
	assert.equal(input.name, ' Ada ')
})
it('does not read extra getters on declared failure and propagates getter exceptions on success', () => {
	let reads = 0
	const input = Object.defineProperty({ age: 'bad' }, 'extra', { get() {
		reads++
		throw new Error('getter failure')
	} })
	const schema = v.looseObject({ name: v.string(), age: v.number() }, 'collect-all')
	assert.deepEqual(schema.execute(input), failure([
		{ path: ['name'], cause: { code: 'missingKey', payload: { key: 'name' } } },
		{ path: ['age'], cause: { code: 'notNumber', payload: { value: 'bad' } } },
	]))
	assert.equal(reads, 0)
	Object.assign(input, { name: 'Ada', age: 25 })
	assert.throws(() => schema.execute(input), /getter failure/)
	assert.equal(reads, 1)
	assert.deepEqual(looseObject({})
		.run(success(new Date(0))), success({}))
	assert.equal(looseObject({})
		.run(success([])).ok, false)
})
it('snapshots extra keys after successful children and skips extras removed before observation', () => {
	const input: Record<string, unknown> = { name: 'Ada', removed: 'before', later: 1 }
	Object.defineProperty(input, 'beforeLater', { enumerable: true, get() {
		delete input.later
		input.addedByGetter = true
		return 'observed'
	} })
	// Ensure the getter comes before the property it removes.
	delete input.later
	input.later = 1
	const child = v.string()
		.transform((value) => {
			delete input.removed
			input.addedByChild = 2
			return value.toUpperCase()
		})
	const schema = v.looseObject({ name: child })
	assert.deepEqual(schema.execute(input), success({ name: 'ADA', beforeLater: 'observed', addedByChild: 2 }))
})
