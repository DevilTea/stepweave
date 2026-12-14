// Differential check of the compile-time spike: every schema below runs on
// the interpreter and on the generated executor, over the same generated
// inputs, and both must return the same Result (shape, key order, property
// attributes, identities into the input) and make the same observable
// operations on the input (Proxy traps and getter reads, in order).
// Usage: node differential.mjs <dist dir> [iterations]
/* eslint-disable antfu/no-top-level-await, no-console -- Standalone check script that reports to the terminal. */
import process from 'node:process'

const dist = process.argv[2] ?? new URL('../../dist', import.meta.url).pathname
const iterations = Number(process.argv[3] ?? 2000)
const { createBuilder } = await import(`${dist}/index.mjs`)
const { string, number, boolean, array, object, strictObject, minLength } = await import(`${dist}/validation.mjs`)
const { trim } = await import(`${dist}/steps.mjs`)
const { generateExecutorFactory } = await import(`${dist}/compile.mjs`)
const b = createBuilder({ string, number, boolean, array, object, strictObject, minLength, trim })

const policies = ['fail-fast', 'collect-all']
const schemas = []
function add(name, schema, shape) {
	schemas.push({ name, schema, shape })
}
// shape: a description used by the input generator.
const S = { t: 'string' }
const N = { t: 'number' }
const B = { t: 'boolean' }
const TM = { t: 'trimMin', min: 3 }
add('string', b.string(), S)
add('number', b.number(), N)
add('boolean', b.boolean(), B)
add('trim-min', b.string()
	.trim()
	.minLength(3), TM)
add('min-negative-zero', b.string()
	.minLength(-0), { t: 'string' })
for (const p of policies) {
	for (const q of policies) {
		add(`object-${p}/${q}`, b.object({ a: b.string(), n: b.number(), t: b.string()
			.trim()
			.minLength(2), arr: b.array(b.object({ id: b.string(), ok: b.boolean() }, q), q), o: b.object({ x: b.number(), y: b.string() }, q) }, p), { t: 'object', keys: { a: S, n: N, t: { t: 'trimMin', min: 2 }, arr: { t: 'array', item: { t: 'object', keys: { id: S, ok: B } } }, o: { t: 'object', keys: { x: N, y: S } } } })
		add(`strict-${p}/${q}`, b.strictObject({ a: b.string(), inner: b.strictObject({ x: b.number(), y: b.boolean() }, q), list: b.array(b.number(), q) }, p), { t: 'object', strict: true, keys: { a: S, inner: { t: 'object', strict: true, keys: { x: N, y: B } }, list: { t: 'array', item: N } } })
	}
	add(`special-keys-${p}`, b.object({ ['__proto__']: b.string(), 0: b.number(), constructor: b.boolean(), 10: b.string(), z: b.string() }, p), { t: 'object', keys: { ['__proto__']: S, 0: N, constructor: B, 10: S, z: S } })
	add(`empty-${p}`, b.object({}, p), { t: 'object', keys: {} })
	add(`empty-strict-${p}`, b.strictObject({}, p), { t: 'object', strict: true, keys: {} })
	add(`array-of-arrays-${p}`, b.array(b.array(b.string()
		.trim()
		.minLength(1), p), p), { t: 'array', item: { t: 'array', item: { t: 'trimMin', min: 1 } } })
}
add('default-policy', b.object({ a: b.string(), b: b.number() }), { t: 'object', keys: { a: S, b: N } })

const isProxy = new WeakSet()

// Deterministic pseudo-random source.
let seed = 12345
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
const pick = list => list[Math.floor(rand() * list.length)]
const junk = [null, undefined, 0, -0, Number.NaN, 1.5, '', ' ', ' ab ', 'abcd', true, false, 1n, Symbol.for('s'), [], {}, [1], ['x']]

// Half the inputs carry no junk, so that every schema also sees valid data.
let junkRate = 0.12
function generate(shape, depth = 0) {
	if (rand() < junkRate || depth > 5)
		return pick(junk)
	switch (shape.t) {
		case 'string': return pick(['', 'a', 'value', ' x ', 'αβγ'])
		case 'number': return pick([0, -0, 1, -1, Number.NaN, Infinity, 3.25])
		case 'boolean': return pick([true, false])
		case 'trimMin': return pick(['', ' ', ' a ', ' ab ', 'abc', '  abcd  ', 'ab'])
		case 'array': {
			const length = Math.floor(rand() * 4)
			const out = Array.from({ length }, () => generate(shape.item, depth + 1))
			if (rand() < 0.1 && length > 1)
				delete out[1]
			return out
		}
		case 'object': {
			const out = {}
			for (const key of Object.keys(shape.keys)) {
				if (rand() < junkRate)
					continue
				Object.defineProperty(out, key, { value: generate(shape.keys[key], depth + 1), enumerable: true, writable: true, configurable: true })
			}
			if (rand() < 0.2)
				out.extra = pick(junk)
			if (rand() < 0.05)
				out[Symbol.for('sym')] = 1
			return out
		}
	}
	throw new Error(shape.t)
}

// Wraps objects in logging Proxies or logging getters, deterministically per
// input, so that both runs see equal but separate inputs.
function instrument(value, log, mode, path = 'root') {
	if (typeof value !== 'object' || value === null)
		return value
	const isArray = Array.isArray(value)
	const copy = isArray ? [] : {}
	if (isArray)
		copy.length = value.length
	for (const key of Reflect.ownKeys(value)) {
		if (isArray && key === 'length')
			continue
		const inner = instrument(value[key], log, mode, `${path}.${String(key)}`)
		if (mode === 'getter') {
			Object.defineProperty(copy, key, { get() {
				log.push(`get ${path}.${String(key)}`)
				return inner
			}, enumerable: true, configurable: true })
		}
		else {
			Object.defineProperty(copy, key, { value: inner, enumerable: true, writable: true, configurable: true })
		}
	}
	if (mode !== 'proxy')
		return copy
	const proxy = new Proxy(copy, {
		get(target, key, receiver) {
			log.push(`get ${path}.${String(key)}`)
			return Reflect.get(target, key, receiver)
		},
		has(target, key) {
			log.push(`has ${path}.${String(key)}`)
			return Reflect.has(target, key)
		},
		getOwnPropertyDescriptor(target, key) {
			log.push(`gopd ${path}.${String(key)}`)
			return Reflect.getOwnPropertyDescriptor(target, key)
		},
		ownKeys(target) {
			log.push(`ownKeys ${path}`)
			return Reflect.ownKeys(target)
		},
	})
	isProxy.add(proxy)
	return proxy
}

// Describes a value, marking objects reachable from the input by their path.
function describe(value, inputs) {
	const seen = new Map()
	function walk(v) {
		if (typeof v === 'number')
			return Object.is(v, -0) ? 'num:-0' : `num:${v}`
		if (typeof v === 'bigint')
			return `big:${v}`
		if (typeof v === 'symbol')
			return `sym:${String(v)}`
		if (typeof v !== 'object' || v === null)
			return `${typeof v}:${String(v)}`
		if (inputs.has(v))
			return `@input:${inputs.get(v)}`
		if (seen.has(v))
			return `@seen:${seen.get(v)}`
		seen.set(v, seen.size)
		const proto = Object.getPrototypeOf(v)
		const parts = [Array.isArray(v) ? 'array' : proto === Object.prototype ? 'object' : proto === null ? 'null-proto' : 'other', Object.isFrozen(v) ? 'frozen' : 'open']
		for (const key of Reflect.ownKeys(v)) {
			const d = Object.getOwnPropertyDescriptor(v, key)
			const flags = `${d.enumerable ? 'e' : ''}${d.writable ? 'w' : ''}${d.configurable ? 'c' : ''}${d.get ? 'g' : ''}`
			parts.push(`${typeof key === 'symbol' ? String(key) : JSON.stringify(key)}[${flags}]=${'value' in d ? walk(d.value) : 'accessor'}`)
		}
		return `{${parts.join(',')}}`
	}
	return walk(value)
}
function indexInputs(value, map = new Map(), path = 'root') {
	if (typeof value === 'object' && value !== null && !map.has(value)) {
		map.set(value, path)
		// Read through Reflect on the raw object only: Proxies are indexed as
		// their own identity and not traversed, so indexing logs nothing.
		if (!isProxy.has(value)) {
			for (const key of Reflect.ownKeys(value)) {
				const d = Object.getOwnPropertyDescriptor(value, key)
				if ('value' in d)
					indexInputs(d.value, map, `${path}.${String(key)}`)
			}
		}
	}
	return map
}

function compiled(schema) {
	const source = generateExecutorFactory(schema)
	if (!source)
		return undefined
	// eslint-disable-next-line no-new-func -- test harness stands in for the bundler's module.
	return new Function(`return ${source}`)()(input => schema.execute(input))
}

function outcome(run, input) {
	try {
		return run(input)
	}
	catch (error) {
		return { thrown: `${error?.constructor?.name}: ${error?.message}` }
	}
}

let compared = 0
let failures = 0
for (const { name, schema, shape } of schemas) {
	const execute = compiled(schema)
	if (!execute) {
		console.log(`DECLINED ${name}`)
		failures++
		continue
	}
	for (let n = 0; n < iterations; n++) {
		junkRate = n % 2 ? 0.12 : 0
		const raw = generate(shape)
		const mode = pick(['plain', 'plain', 'getter', 'proxy'])
		const runs = [schema.execute.bind(schema), execute].map((run) => {
			const log = []
			const input = instrument(raw, log, mode)
			const inputs = indexInputs(input)
			const result = outcome(run, input)
			return `${describe(result, inputs)} | ${log.join(';')}`
		})
		compared++
		if (runs[0] !== runs[1]) {
			failures++
			if (failures < 6)
				console.log(`DIFF ${name} ${mode}\n  interpreter: ${runs[0].slice(0, 800)}\n  compiled:    ${runs[1].slice(0, 800)}`)
		}
	}
}

// A then on Object.prototype keeps the interpreter, with the same lookups.
{
	const schema = schemas.find(s => s.name === 'object-collect-all/collect-all').schema
	const execute = compiled(schema)
	const input = { a: 'x', n: 1, t: ' ab ', arr: [{ id: 'q', ok: true }], o: { x: 1, y: 'y' } }
	const count = (run) => {
		let calls = 0
		// eslint-disable-next-line no-extend-native -- the check installs and removes a then getter.
		Object.defineProperty(Object.prototype, 'then', { get() {
			calls++
			return undefined
		}, configurable: true })
		try {
			return `${describe(run(input), indexInputs(input))} then=${calls}`
		}
		finally {
			delete Object.prototype.then
		}
	}
	const [a, c] = [count(i => schema.execute(i)), count(execute)]
	compared++
	if (a !== c) {
		failures++
		console.log(`DIFF then-lookups\n  ${a}\n  ${c}`)
	}
}
console.log(`${schemas.length} schemas, ${compared} comparisons, ${failures} differences`)
process.exitCode = failures ? 1 : 0
