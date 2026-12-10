/* eslint-disable no-console -- Standalone reproducible research report. */
// Research only. No public strict serialization contract.
import assert from 'node:assert/strict'
import process from 'node:process'

function probe(value, isRawJSON = JSON.isRawJSON ?? (() => false)) {
	const visited = []
	const paths = new WeakMap()
	let rejected
	try {
		const text = JSON.stringify(value, function (key, current) {
			const parent = paths.get(this)
			const path = parent === undefined ? [] : [...parent, Array.isArray(this) ? Number(key) : key]
			const raw = isRawJSON(current)
			visited.push({ path, type: typeof current, raw })
			if (current !== null && typeof current === 'object')
				paths.set(current, path)
			if (raw)
				return current
			if (current === undefined || ['function', 'symbol', 'bigint'].includes(typeof current)) {
				rejected = { path, reason: typeof current }
				throw new Error('rejected slot')
			}
			return current
		})
		return { ok: true, text, visited }
	}
	catch (error) {
		return { ok: false, rejected, error, visited }
	}
}

function rejectedAt(value, path, reason) {
	const result = probe(value)
	assert.equal(result.ok, false)
	assert.deepEqual(result.rejected, { path, reason })
	return result
}

rejectedAt({ nested: [{ x: undefined }] }, ['nested', 0, 'x'], 'undefined')
rejectedAt({ '': undefined }, [''], 'undefined')
rejectedAt(Array.from({ length: 1 }), [0], 'undefined')
rejectedAt({ x: 1n }, ['x'], 'bigint')
rejectedAt({ x: Symbol('x') }, ['x'], 'symbol')
rejectedAt({ x: () => 0 }, ['x'], 'function')

let reads = 0
let calls = 0
const once = probe({
	get nested() {
		reads++
		return {
			toJSON() {
				calls++
				return { x: 1 }
			},
		}
	},
})
assert.equal(once.text, '{"nested":{"x":1}}')
assert.equal(reads, 1)
assert.equal(calls, 1)
const alias = { x: 1 }
assert.equal(probe({ a: alias, b: alias }).text, '{"a":{"x":1},"b":{"x":1}}')

// Native iteration does not visit symbol-keyed and non-enumerable properties,
// Map/Set contents, or the input object before its toJSON has run.
assert.equal(probe({ [Symbol('hidden')]: undefined }).text, '{}')
assert.equal(probe(Object.defineProperty({}, 'hidden', { value: undefined })).text, '{}')
assert.equal(probe(new Map([['x', undefined]])).text, '{}')
assert.equal(probe({ hidden: undefined, toJSON: () => 1 }).text, '1')
assert.equal(probe(new Object(Infinity)).text, 'null')
assert.equal(probe(-0).text, '0')
assert.equal(probe(Infinity).text, 'null')

// An exception before the replacer is called cannot be located from the
// callback's observations. Two different failing keys give identical traces.
const marker = new Error('getter threw')
function throwingGetter(key) {
	return Object.defineProperty({}, key, { enumerable: true, get() {
		throw marker
	} })
}
const getterA = probe(throwingGetter('a'))
const getterB = probe(throwingGetter('b'))
assert.equal(getterA.error, marker)
assert.equal(getterB.error, marker)
assert.equal(getterA.rejected, undefined)
assert.deepEqual(getterA.visited, getterB.visited)
const toJSONError = probe({ child: { toJSON() {
	throw marker
} } })
assert.equal(toJSONError.error, marker)
assert.deepEqual(toJSONError.visited, getterA.visited)
const cycle = {}
cycle.self = cycle
const circular = probe(cycle)
assert(circular.error instanceof TypeError)
assert.equal(circular.rejected, undefined)

// Sparse arrays can read an inherited slot; native traversal does not reject it.
const sparse = []
sparse.length = 1
Object.setPrototypeOf(sparse, { 0: 7 })
assert.equal(probe(sparse).text, '[7]')

if (typeof JSON.rawJSON === 'function' && typeof JSON.isRawJSON === 'function') {
	const raw = JSON.rawJSON('9007199254740993')
	const result = probe({ id: raw })
	assert.equal(result.text, '{"id":9007199254740993}')
	assert.deepEqual(result.visited.at(-1), { path: ['id'], type: 'object', raw: true })
	assert.equal(probe({ rawJSON: '9007199254740993' }).visited[0].raw, false)
	assert.equal(probe({ x: JSON.rawJSON('1e400') }).text, '{"x":1e400}')
	// Simulated missing detector: normal serialization still delegates to native.
	assert.equal(probe({ id: raw }, () => false).text, result.text)
	console.log('Raw JSON brand, exact lexical output, and missing-detector path verified')
}
else {
	assert.equal(probe({ x: 1 }).text, '{"x":1}')
	console.log('Raw JSON unavailable; ordinary native path verified')
}

console.log(process.version, 'replacer observations verified:', {
	reads,
	calls,
	getterFailurePathsIndistinguishable: true,
	circularNativeError: circular.error.name,
	ignoredSlotsAndNativeConversions: true,
})
