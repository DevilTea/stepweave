import assert from 'node:assert/strict'

const symbol = Symbol('extra')
const input = {}
let reads = 0
Object.defineProperties(input, {
	name: { value: 'Ada', enumerable: true },
	hidden: { value: 1, enumerable: false },
})
Object.defineProperty(input, '__proto__', { value: 'safe', enumerable: true })
Object.defineProperty(input, symbol, { value: 'symbol', enumerable: false })
Object.defineProperty(input, 'derived', { enumerable: true, get() {
	reads++
	return this.name.toUpperCase()
} })
const shape = { name: true }
const keys = Reflect.ownKeys(shape)
const known = new Set(keys)
const extras = Reflect.ownKeys(input)
	.filter(key => !known.has(key))
assert.deepEqual(extras, ['hidden', '__proto__', 'derived', symbol])

// The legacy descriptor copy runs the accessor against another receiver.
const descriptors = Object.getOwnPropertyDescriptors(input)
delete descriptors.name
const descriptorCopy = Object.defineProperties({ name: 'changed' }, descriptors)
assert.equal(reads, 0)
assert.equal(descriptorCopy.derived, 'CHANGED')
assert.equal(reads, 1)
const source = new class {
	#secret = 7
	getSecret = Object.getOwnPropertyDescriptor(this.constructor.prototype, 'secret').get
	get secret() {
		return this.#secret
	}
}()
Object.defineProperty(source, 'ownSecret', { get: source.getSecret, enumerable: true })
const legacy = Object.defineProperties({}, Object.getOwnPropertyDescriptors(source))
assert.throws(() => legacy.ownSecret, TypeError)

// Candidate: only after declared children succeed, observe the extras once
// against the original receiver, and materialize them as own data properties.
function copyExtraValues(value, known, output) {
	for (const key of Reflect.ownKeys(value)) {
		if (known.has(key))
			continue
		const desc = Object.getOwnPropertyDescriptor(value, key)
		if (!desc)
			continue
		Object.defineProperty(output, key, { value: Reflect.get(value, key), writable: true, configurable: true, enumerable: desc.enumerable })
	}
	return output
}
const copied = copyExtraValues(input, known, { name: 'changed' })
assert.equal(copied.derived, 'ADA')
assert.equal(reads, 2)
assert.equal(copied.hidden, 1)
assert.equal(copied[symbol], 'symbol')
assert.equal(Object.hasOwn(copied, '__proto__'), true)
assert.equal(Reflect.get(copied, '__proto__'), 'safe')
assert.equal(Object.getPrototypeOf(copied), Object.prototype)
assert.equal(Object.getOwnPropertyDescriptor(copied, 'hidden').enumerable, false)
assert.equal(Object.getOwnPropertyDescriptor(copied, symbol).enumerable, false)
assert.equal(Object.getOwnPropertyDescriptor(copied, 'derived').get, undefined)
assert.equal(copyExtraValues(source, new Set(), {}).ownSecret, 7)
