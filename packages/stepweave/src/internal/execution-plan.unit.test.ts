/* eslint-disable no-extend-native -- Exercise and restore the inherited Result then boundary. */
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, defineStepFactory, failure, success } from '../index'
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
	// The bound string leaves do not look up then (Round 62), so both fields
	// are read before the object Step checks its own Result.
	const expected = { reads: 2, message: 'thenable in sync callback' }
	assert.deepEqual(run(p.execute), expected)
	assert.deepEqual(run(plan.execute), expected)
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

it('does not look up then on a bound leaf Result, as the interpreter does not', () => {
	const original = Object.getOwnPropertyDescriptor(Object.prototype, 'then')
	function executeRewritten(execute: (value: string) => unknown) {
		let lookups = 0
		try {
			Object.defineProperty(Object.prototype, 'then', {
				configurable: true,
				get(this: { ok?: boolean, error?: unknown }) {
					lookups++
					if (this.ok === true) {
						this.ok = false
						this.error = 'forged'
					}
				},
			})
			return { result: execute('good'), lookups }
		}
		finally {
			if (original)
				Object.defineProperty(Object.prototype, 'then', original)
			else Reflect.deleteProperty(Object.prototype, 'then')
		}
	}
	// Round 62: built-in bound leaves skip the per-call Result check, so a
	// then getter on Object.prototype is never reached and cannot rewrite the
	// Result. Custom Steps keep the check (see sync-execution tests).
	for (const pipeline of [b.string(), b.input<string>()
		.trim()]) {
		const prepared = prepareExecutionPlan(pipeline)
		assert.equal(prepared.kind, 'plan')
		for (const execute of [pipeline.execute, prepared.execute])
			assert.deepEqual(executeRewritten(execute), { result: success('good'), lookups: 0 })
	}
})

it('keeps the Result check for a custom leaf under a reentrant then getter', () => {
	const original = Object.getOwnPropertyDescriptor(Object.prototype, 'then')
	const custom = defineStepFactory('custom-text', { mode: 'sync' })
		.description('Custom text')
		.contract<{ input: unknown, output: unknown }>()
		.implement(({ step }) => () => step(({ value, success }) => success(value)))
		.build()()
	for (const [step, valid, invalid, code] of [
		[string(), 'text', 1, 'notText'],
		[number(), 1, 'text', 'notNumber'],
	] as const) {
		const prior = failure('prior')
		assert.equal(step.run(prior), prior)
		let lookups = 0
		let result: unknown
		let customThrown: unknown
		try {
			Object.defineProperty(Object.prototype, 'then', {
				configurable: true,
				get(this: { ok?: boolean, error?: unknown }) {
					lookups++
					if (this.ok === true) {
						this.ok = false
						this.error = 'forged'
					}
				},
			})
			result = step.run(success(valid))
			try {
				custom.run(success(valid))
			}
			catch (error) {
				customThrown = error
			}
		}
		finally {
			if (original)
				Object.defineProperty(Object.prototype, 'then', original)
			else Reflect.deleteProperty(Object.prototype, 'then')
		}
		// Built-in primitive leaves never look up then (Round 62).
		assert.deepEqual(result, success(valid))
		// The custom leaf still verifies its Result and catches the rewrite.
		assert(customThrown instanceof TypeError)
		assert.match(customThrown.message, /invalid Result|unrecognized|undeclared/)
		assert(lookups > 0)
		assert.deepEqual(step.run(success(invalid)), failure([{ path: [], cause: { code, payload: { value: invalid } } }]))
		assert.deepEqual(step.run(success(valid)), success(valid))
	}
})
