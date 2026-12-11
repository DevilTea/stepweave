/* eslint-disable antfu/no-top-level-await -- Standalone benchmark runner. */
import assert from 'node:assert/strict'
import { arch, cpus, platform } from 'node:os'
import { performance } from 'node:perf_hooks'
import process from 'node:process'
import { createBuilder, success } from 'stepweave'
import { trim } from 'stepweave/steps'
import { array, literal, minLength, object, string, union } from 'stepweave/validation'
import { writeReport } from '../consumer-env.mjs'

const warmupMs = 125
const sampleMs = 100
const samples = 7
let sink = 0
const results = []
function syncSample(fn, ms) {
	const start = performance.now()
	let n = 0
	do {
		for (let i = 0; i < 128; i++)
			sink ^= fn(n + i)
		n += 128
	} while (performance.now() - start < ms)
	return (performance.now() - start) * 1e6 / n
}
async function asyncSample(fn, ms) {
	const start = performance.now()
	let n = 0
	do {
		for (let i = 0; i < 128; i++)
			sink ^= await fn(n + i)
		n += 128
	} while (performance.now() - start < ms)
	return (performance.now() - start) * 1e6 / n
}
async function bench(name, fn, asynchronous = false) {
	const sample = asynchronous ? asyncSample : syncSample
	await sample(fn, warmupMs)
	const timings = []
	for (let i = 0; i < samples; i++)
		timings.push(await sample(fn, sampleMs))
	timings.sort((a, b) => a - b)
	const row = { name, medianNs: Math.round(timings[3]), minNs: Math.round(timings[0]), maxNs: Math.round(timings[6]) }
	results.push(row)
	process.stdout.write(`${JSON.stringify(row)}\n`)
}
const inc = x => x + 1
for (const n of [1, 10, 50, 100]) {
	let p = createBuilder()
		.input()
	for (let j = 0; j < n; j++) p = p.transform(inc)
	assert.deepEqual(p.execute(2), success(2 + n))
	await bench(`direct-${n}`, (i) => {
		let value = i
		for (let j = 0; j < n; j++)
			value = inc(value)
		return success(value).value
	})
	await bench(`execute-${n}`, i => p.execute(i).value)
}
const p = createBuilder({ string, trim, minLength })
	.string()
	.trim()
	.minLength(3)
assert.equal(p.execute(' abc ').ok, true)
assert.equal(p.execute(' x ').ok, false)
await bench('validation-success', i => p.execute(` abc ${i % 2}`).value.length)
await bench('validation-fail-last', i => p.execute(i % 2 ? ' x ' : ' y ').error.length)
await bench('validation-fail-first', i => p.execute(i).error.length)
const s = object({ name: string(), kind: union([literal('a'), literal('b')]), tags: array(string(), 'collect-all') }, 'collect-all')
const good = { name: 'abc', kind: 'b', tags: ['x', 'y', 'z'] }
const bad = { name: 1, kind: 'c', tags: [0, 1, 'z'] }
assert.equal(s.run(success(good)).ok, true)
assert.equal(s.run(success(bad)).error.length, 5)
await bench('nested-success', () => s.run(success(good)).value.tags.length)
await bench('nested-collect-failure', () => s.run(success(bad)).error.length)
for (const n of [10, 50, 100, 200]) {
	const steps = Array.from({ length: n }, () => createBuilder()
		.transform(inc))
	const builder = createBuilder()
	await bench(`builder-transform-${n}`, () => {
		let b = builder.input()
		for (let j = 0; j < n; j++) b = b.transform(inc)
		return b.definition.steps.length
	})
	await bench(`builder-append-${n}`, () => {
		let b = builder.input()
		for (const st of steps)
			b = b.use(st)
		return b.definition.steps.length
	})
}
for (const n of [1, 10, 50]) {
	let p = createBuilder()
		.async()
		.input()
	for (let j = 0; j < n; j++) p = p.transformAsync(inc)
	assert.deepEqual(await p.execute(2), success(2 + n))
	await bench(`async-execute-${n}`, async i => (await p.execute(i)).value, true)
}
writeReport('runtime.json', { node: process.version, platform: platform(), architecture: arch(), cpu: cpus()[0]?.model, warmupMs, sampleMs, samples, cases: results, sink })
process.stdout.write('Runtime benchmark report saved.\n')
