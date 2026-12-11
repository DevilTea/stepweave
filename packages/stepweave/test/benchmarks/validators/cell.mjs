/* eslint-disable antfu/no-top-level-await -- Isolated benchmark worker. */
import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'
import process from 'node:process'
import { loadAdapter } from './adapters.mjs'
import { fixtures, measurement } from './fixtures.mjs'

const [adapter, scenario, valcheckerEntry, verifyOnly] = process.argv.slice(2)
const api = await loadAdapter(adapter, valcheckerEntry)
const fixture = fixtures[scenario]
assert(fixture, `Unknown scenario: ${scenario}`)
const inputs = Array.from({ length: measurement.inputs }, (_, index) => fixture.input(index))
const original = structuredClone(inputs)
const createRunner = () => api.run(fixture.schema(api))
const execute = createRunner()
for (const [index, input] of inputs.entries()) {
	const result = execute(input)
	assert.equal(api.ok(result), !fixture.paths)
	if (fixture.paths) {
		assert.deepEqual(api.issues(result)
			.map(api.path), fixture.paths)
	}
	else {
		assert.deepEqual(api.value(result), fixture.output(index))
	}
}
assert.deepEqual(inputs, original, 'Fixture inputs were mutated during preflight')

const row = { adapter, scenario, verifiedInputs: inputs.length }
if (!verifyOnly) {
	const ring = Array.from({ length: measurement.retained })
	let sink = 0
	const invoke = fixture.construct ? createRunner : index => execute(inputs[index % inputs.length])
	function consume(result) {
		if (fixture.construct)
			return typeof result === 'function' ? 1 : 0
		if (fixture.paths)
			return api.issues(result).length
		const value = api.value(result)
		return typeof value === 'string' ? value.length : Object.keys(value).length
	}
	function sample(ms) {
		const start = performance.now()
		let count = 0
		let elapsed
		do {
			for (let index = 0; index < 128; index++) {
				const result = invoke(count + index)
				ring[(count + index) % ring.length] = result
				sink ^= consume(result)
			}
			count += 128
			elapsed = performance.now() - start
		} while (elapsed < ms)
		return elapsed * 1e6 / count
	}
	sample(measurement.warmupMs)
	row.samplesNs = Array.from({ length: measurement.samples }, () => sample(measurement.sampleMs))
	row.medianNs = row.samplesNs.toSorted((a, b) => a - b)[Math.floor(row.samplesNs.length / 2)]
	row.sink = sink
	assert.equal(ring.filter(value => value !== undefined).length, measurement.retained)
	assert.deepEqual(inputs, original, 'Fixture inputs were mutated during timing')
}
process.stdout.write(`${JSON.stringify(row)}\n`)
