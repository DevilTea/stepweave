/* eslint-disable no-console -- Standalone research report. */
// Research only: not a public implementation or numerical contract.
import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'

// Valchecker 38a7163: same number predicate, with the constant inlined.
function legacy(value, divisor) {
	if (!Number.isFinite(value))
		return false
	const remainder = value % divisor
	if (remainder === 0)
		return true
	const reconstructed = Math.round(value / divisor) * divisor
	if (!Number.isFinite(reconstructed))
		return false
	const tolerance = Math.max(1, Math.abs(value), Math.abs(reconstructed)) * (Number.EPSILON * 8)
	return Math.abs(value - reconstructed) <= tolerance
}

function decimalParts(value) {
	const [mantissa, exponent = '0'] = String(Math.abs(value))
		.split('e')
	const [whole, fraction = ''] = mantissa.split('.')
	return [BigInt(whole + fraction), Number(exponent) - fraction.length]
}

function decimalFactory(divisor) {
	assert(Number.isFinite(divisor) && divisor !== 0)
	const [coefficient, exponent] = decimalParts(divisor)
	const safeDivisor = Number.isSafeInteger(divisor)
	return (value) => {
		if (!Number.isFinite(value))
			return false
		if (value === 0)
			return true
		if (safeDivisor && Number.isSafeInteger(value))
			return value % divisor === 0
		const [n, e] = decimalParts(value)
		const delta = e - exponent
		return delta >= 0
			? (n * 10n ** BigInt(delta)) % coefficient === 0n
			: n % (coefficient * 10n ** BigInt(-delta)) === 0n
	}
}

// Independent decimal oracle: scale every finite canonical decimal string
// to an integer in units of 10^-324, regardless of divisor or fast path.
function decimalOracleInteger(value) {
	const [, whole, fraction = '', exponent = '0'] = /^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/.exec(String(Math.abs(value)))
	const trailing = 324 + Number(exponent) - fraction.length
	assert(trailing >= 0)
	return BigInt(whole + fraction + '0'.repeat(trailing))
}

function decimalOracle(value, divisor) {
	return Number.isFinite(value) && decimalOracleInteger(value) % decimalOracleInteger(divisor) === 0n
}

// Independent binary oracle, interpreting each IEEE-754 bit pattern as an
// integer multiple of 2^-1074. No floating division or remainder involved.
const buffer = new DataView(new ArrayBuffer(8))
function binaryInteger(value) {
	buffer.setFloat64(0, Math.abs(value))
	const bits = buffer.getBigUint64(0)
	const exponent = Number(bits >> 52n)
	const fraction = bits & ((1n << 52n) - 1n)
	return exponent === 0 ? fraction : ((1n << 52n) | fraction) << BigInt(exponent - 1)
}
function binaryOracle(value, divisor) {
	return Number.isFinite(value) && binaryInteger(value) % binaryInteger(divisor) === 0n
}

const methods = {
	binary: (v, d) => v % d === 0,
	quotient: (v, d) => Number.isInteger(v / d),
	legacy,
	// Illustrative explicit tolerance, in units of the divisor (not a proposal).
	bounded: (v, d) => {
		const r = Math.abs(v % d)
		const magnitude = Math.abs(d)
		return Math.min(r, magnitude - r) / magnitude <= 1e-12
	},
	decimal: (v, d) => decimalFactory(d)(v),
}

for (const divisor of [0, -0, NaN, Infinity, -Infinity])
	assert.throws(() => decimalFactory(divisor))

const cases = [
	[0.3, 0.1],
	[0.1 + 0.2, 0.1],
	[1e-16, 1e-15],
	[1e-18, 1e-10],
	[1e16, 3],
	[1e15 + 0.25, 1],
	[Number.MIN_VALUE, 1],
	[1e-20, 1],
	[1000000000000000100, 100],
	[1000000000000000100, 128],
	[Number.MAX_VALUE, 0.1],
	[Number.MIN_VALUE, Number.MIN_VALUE],
	[3e-323, 1e-323],
	[1e-323, 5e-324],
	[1, 0.1],
	[1, 0.3],
	[0, 3],
	[-0, -3],
	[-0.3, -0.1],
	[Number.NaN, 1],
	[Infinity, 1],
	[-Infinity, 1],
	[1, Number.MIN_VALUE],
	[Number.MIN_VALUE, Number.MAX_VALUE],
]
console.table(cases.map(([v, d]) => ({
	v: Object.is(v, -0) ? '-0' : String(v),
	d: String(d),
	...Object.fromEntries(Object.entries(methods)
		.map(([name, test]) => [name, test(v, d)])),
})))

let seed = 0x5EED1234
function random32() {
	seed ^= seed << 13
	seed ^= seed >>> 17
	seed ^= seed << 5
	return seed >>> 0
}
function randomFinite() {
	do {
		buffer.setUint32(0, random32())
		buffer.setUint32(4, random32())
		const value = buffer.getFloat64(0)
		if (Number.isFinite(value))
			return value
	} while (true)
}

function nextUp(value) {
	if (value === 0)
		return Number.MIN_VALUE
	buffer.setFloat64(0, value)
	buffer.setBigUint64(0, buffer.getBigUint64(0) + (value > 0 ? 1n : -1n))
	return buffer.getFloat64(0)
}

const datasets = {
	boundaries: cases,
	randomBits: [],
	safeIntegers: [],
	nearSafeLimit: [],
	decimalConstructed: [],
	decimalNeighbors: [],
	binaryConstructed: [],
}
for (let i = 0; i < 20000; i++) {
	const d = randomFinite()
	if (d !== 0)
		datasets.randomBits.push([randomFinite(), d])
	const n = random32() % 10000 + 1
	const k = random32() % 10000 + 1
	datasets.safeIntegers.push([i % 2 ? n * k : n * k + 1, n])
	datasets.nearSafeLimit.push([Number.MAX_SAFE_INTEGER + (i - 10000), i % 2 ? -n : n])

	// Construct exact decimal multiples before converting to Number.
	const e = random32() % 633 - 324
	const divisor = Number(`${n}e${e}`)
	const value = Number(`${n * k}e${e}`)
	if (Number.isFinite(divisor) && divisor !== 0 && Number.isFinite(value) && value !== 0) {
		datasets.decimalConstructed.push([value, divisor])
		datasets.decimalNeighbors.push([nextUp(value), divisor])
	}

	// Construct exact binary multiples when the multiplication remains exact.
	const b = randomFinite()
	const multiplier = 2 ** (random32() % 21)
	if (b !== 0 && Number.isFinite(b * multiplier))
		datasets.binaryConstructed.push([b * multiplier, b])
}
const report = []
for (const [dataset, pairs] of Object.entries(datasets)) {
	const disagreements = Object.fromEntries(Object.keys(methods)
		.map(name => [name, [0, 0]]))
	let decimalTrue = 0
	let binaryTrue = 0
	for (const [v, d] of pairs) {
		const expectedDecimal = decimalOracle(v, d)
		const expectedBinary = binaryOracle(v, d)
		decimalTrue += Number(expectedDecimal)
		binaryTrue += Number(expectedBinary)
		for (const [name, test] of Object.entries(methods)) {
			const actual = test(v, d)
			if (actual && !expectedDecimal)
				disagreements[name][0]++
			if (!actual && expectedDecimal)
				disagreements[name][1]++
			if (name === 'decimal')
				assert.equal(actual, expectedDecimal, `decimal: ${v}, ${d}`)
			if (name === 'binary')
				assert.equal(actual, expectedBinary, `binary: ${v}, ${d}`)
		}
	}
	report.push({ dataset, pairs: pairs.length, decimalTrue, binaryTrue, ...Object.fromEntries(Object.entries(disagreements)
		.map(([name, counts]) => [name, counts.join('/')])) })
}
console.log('Compared with exact canonical-decimal oracle: false accept / false reject (binary has a different contract).')
console.table(report)

// Microbenchmark the already-configured predicate, not Step/Definition runtime.
// Reuse the same values and divisor for every method, warm up, report median.
for (const [name, values, d] of [
	['safe integers', Array.from({ length: 4096 }, (_, i) => i), 3],
	['decimals', Array.from({ length: 4096 }, (_, i) => Number(`${i}e-2`)), 0.03],
	['extreme exponent', Array.from({ length: 4096 }, (_, i) => Number(`${i + 1}e300`)), 1e-300],
]) {
	const result = {}
	for (const [method, test] of Object.entries(methods)) {
		const predicate = method === 'decimal' ? decimalFactory(d) : v => test(v, d)
		const samples = []
		let count = 0
		for (let round = 0; round < 9; round++) {
			const start = performance.now()
			for (let repeat = 0; repeat < 15; repeat++) {
				for (const v of values)
					count += Number(predicate(v))
			}
			if (round >= 2)
				samples.push((performance.now() - start) * 1e6 / (values.length * 15))
		}
		result[method] = { ns: Math.round(samples.sort((a, b) => a - b)[3]), count }
	}
	console.log(name, JSON.stringify(result))
}
