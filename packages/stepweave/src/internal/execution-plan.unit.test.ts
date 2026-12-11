/* eslint-disable no-extend-native -- Exercise and restore the inherited Result then boundary. */
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../index'
import { trim } from '../steps'
import { array, literal, minLength, number, object, string } from '../validation'
import { prepareExecutionPlan } from './execution-plan'
import { enableLoweringCapture, registerLowering } from './lowering'

const b = createBuilder({ string, number, literal, trim, minLength, array, object })
const uncaptured = b.string()
enableLoweringCapture()

it('falls back for a graph configured before private capture', () => {
	assert.equal(prepareExecutionPlan(uncaptured).execute, uncaptured.execute)
})
function text() {
	return b.string()
		.trim()
		.minLength(3)
}

it('prepares closed synchronous graphs with the same Results, including nested collection policies', () => {
	const key = Symbol('key')
	const shape = { ['__proto__']: b.number(), [key]: text(), items: b.array(b.literal(NaN), 'collect-all') }
	const p = b.object(shape, 'collect-all')
	const prepared = prepareExecutionPlan(p)
	assert.equal(prepared.kind, 'plan')
	const sparse: unknown[] = []
	sparse.length = 3
	for (const value of [null, {}, [], { ['__proto__']: -0, [key]: ' abcd ', items: [NaN] }, { ['__proto__']: 'bad', [key]: ' x ', items: sparse }])
		assert.deepEqual(prepared.execute(value), p.execute(value))
})

it('rejects unsupported graphs before execution and does not replay effects', () => {
	let calls = 0
	const p = b.string()
		.transform((value) => {
			calls++
			return value
		})
	const nested = b.object({ a: p })
	const plan = prepareExecutionPlan(nested)
	assert.equal(plan.kind, 'interpreter')
	assert.equal(plan.execute, nested.execute)
	assert.equal(calls, 0)
	assert.deepEqual(plan.execute({ a: 'a' }), success({ a: 'a' }))
	assert.equal(calls, 1)
	const async = b.async()
		.string()
	assert.equal(prepareExecutionPlan(async).execute, async.execute)
	assert.throws(() => prepareExecutionPlan({ ...nested }), /Unowned Pipeline/)
})

it('retains checked sync Result behavior when inherited then changes during a getter', () => {
	const p = b.object({ a: b.string(), b: b.string() })
	const plan = prepareExecutionPlan(p)
	assert.equal(plan.kind, 'plan')
	const original = Object.getOwnPropertyDescriptor(Object.prototype, 'then')
	function run(execute: typeof p.execute | typeof plan.execute) {
		let reads = 0
		let thrown: unknown
		try {
			execute({
				get a() {
					reads++
					Object.defineProperty(Object.prototype, 'then', { configurable: true, value() {} })
					return 'a'
				},
				get b() {
					reads++
					return 'b'
				},
			})
		}
		catch (e) { thrown = e }
		finally {
			if (original)
				Object.defineProperty(Object.prototype, 'then', original)
			else Reflect.deleteProperty(Object.prototype, 'then')
		}
		assert(thrown instanceof TypeError)
		return { reads, message: thrown.message }
	}
	assert.deepEqual(run(plan.execute), run(p.execute))
})

it('keeps the configured recipe input, output and failure types', () => {
	if (false) {
		// @ts-expect-error -- A string Step cannot lower to number.
		registerLowering(string(), () => () => success(123))
		// @ts-expect-error -- A string Step cannot introduce a new failure payload.
		registerLowering(string(), () => () => failure('wrong'))
		// @ts-expect-error -- Input is unknown, not necessarily string.
		registerLowering(string(), () => (value: string) => success(value))
	}
})

it('checks failure provenance after a Result is rewritten during then lookup', () => {
	const original = Object.getOwnPropertyDescriptor(Object.prototype, 'then')
	function executeRewritten(execute: (value: string) => unknown) {
		let thrown: unknown
		try {
			Object.defineProperty(Object.prototype, 'then', {
				configurable: true,
				get(this: { ok?: boolean, error?: unknown }) {
					if (this.ok === true) {
						this.ok = false
						this.error = 'forged'
					}
				},
			})
			execute('good')
		}
		catch (error) {
			thrown = error
		}
		finally {
			if (original)
				Object.defineProperty(Object.prototype, 'then', original)
			else Reflect.deleteProperty(Object.prototype, 'then')
		}
		assert(thrown instanceof TypeError)
		return thrown.message
	}
	for (const [pipeline, message] of [
		[b.string(), 'unrecognized failure result'],
		[b.input<string>()
			.trim(), 'undeclared own failure'],
	] as const) {
		const prepared = prepareExecutionPlan(pipeline)
		assert.equal(prepared.kind, 'plan')
		assert.equal(executeRewritten(pipeline.execute), message)
		assert.equal(executeRewritten(prepared.execute), message)
	}
})

it('retains direct primitive Step provenance under a reentrant then getter', () => {
	const original = Object.getOwnPropertyDescriptor(Object.prototype, 'then')
	for (const [step, valid, invalid, code] of [
		[string(), 'text', 1, 'notText'],
		[number(), 1, 'text', 'notNumber'],
	] as const) {
		const prior = failure('prior')
		assert.equal(step.run(prior), prior)
		let entering = false
		let inner: unknown
		try {
			Object.defineProperty(Object.prototype, 'then', {
				configurable: true,
				get(this: { ok?: boolean, error?: unknown }) {
					if (!entering && this.ok === true) {
						entering = true
						inner = step.run(success(invalid))
						this.ok = false
						this.error = 'forged'
					}
				},
			})
			assert.throws(() => step.run(success(valid)), /unrecognized failure result/)
		}
		finally {
			if (original)
				Object.defineProperty(Object.prototype, 'then', original)
			else Reflect.deleteProperty(Object.prototype, 'then')
		}
		assert.deepEqual(inner, failure([{ path: [], cause: { code, payload: { value: invalid } } }]))
		assert.deepEqual(step.run(success(valid)), success(valid))
	}
})
