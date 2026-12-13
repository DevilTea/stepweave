import type { Failure, Result, Step } from './index'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, defineStepFactory, failure, success } from './index'
import { getRuntime, reuseInternalChildHandles, verifyResult } from './internal/core'
import { trim } from './steps'
import { array, minLength, object, string } from './validation'

it('keeps per-invocation leaf context, own code checks and skipped failure identity', () => {
	const contexts: object[] = []
	const handles: object[] = []
	const failures: object[] = []
	const thrown = new Error('leaf')
	const factory = defineStepFactory('test/leaf-own', { mode: 'sync' })
		.description('Own leaf')
		.contract<{ input: number, output: number, failures: { invalid: void } }>()
		.failureDocs({ invalid: { description: 'Invalid' } })
		.implement(({ step }) => () => step((ctx) => {
			contexts.push(ctx)
			handles.push(ctx.children)
			failures.push(ctx.fail)
			assert(Object.isFrozen(ctx.children))
			if (ctx.value === 0)
				return ctx.fail('invalid')
			if (ctx.value === 1)
				return failure({ code: 'invalid' })
			if (ctx.value === 2)
				return failure({ code: 'forged' }) as never
			if (ctx.value === 3)
				return { ok: true } as never
			if (ctx.value === 4)
				return Promise.resolve(success(4)) as never
			if (ctx.value === 5)
				throw thrown
			return ctx.success(ctx.value)
		}))
		.build()
	const p = factory()
	const prior = failure('prior')
	assert.equal(p.run(prior), prior)
	assert.equal(contexts.length, 0)
	assert.deepEqual(p.run(success(0)), failure({ code: 'invalid' }))
	assert.deepEqual(p.run(success(1)), failure({ code: 'invalid' }))
	assert.notEqual(contexts[0], contexts[1])
	assert.notEqual(handles[0], handles[1])
	assert.notEqual(failures[0], failures[1])
	assert.throws(() => p.run(success(2)), /undeclared own failure/)
	assert.throws(() => p.run(success(3)), /invalid Result/)
	assert.throws(() => p.run(success(4)), /thenable in sync/)
	assert.throws(() => p.run(success(5)), e => e === thrown)
	assert.deepEqual(p.run(success(6)), success(6))
})

it('accepts any current projected failure but rejects stale, escaped, cloned and reentrant failures', () => {
	let projected = 0
	let saved: Failure<string> | undefined
	let escaped: ((error: string) => Failure<string>) | undefined
	let leaf!: Step<number, number, string>
	// A custom author may reuse a built-in's descriptive operation name.
	assert.equal(string().definition.operation, 'string')
	const factory = defineStepFactory('string', { mode: 'sync' })
		.description('Projected leaf')
		.contract<{ input: number, output: number, failures: { invalid: { value: number } }, failureOutput: { kind: 'project', error: string } }>()
		.failureDocs({ invalid: { description: 'Invalid' } })
		.failureOutput('project')
		.implement(({ step }) => () => step({
			projectOwn: ({ payload }) => {
				projected++
				return String(payload.value)
			},
			execute: ({ value, success, fail, failWith }) => {
				switch (value) {
					case 0: {
						const first = fail('invalid', { value })
						failWith('second')
						saved = first
						escaped = failWith
						return first
					}
					case 1: return saved!
					case 2: return escaped!('escaped')
					case 3: return { ...failWith('clone') }
					case 4: return leaf.run({ ok: true, value: 5 })
					case 5: return failWith('inner')
					case 6: return failure('raw')
					case 7: return success(7)
					default: return fail('invalid', { value })
				}
			},
		}))
		.build()
	leaf = factory()
	assert.deepEqual(leaf.run(success(0)), failure('0'))
	assert.equal(projected, 1)
	for (const input of [1, 2, 3, 4, 6])
		assert.throws(() => leaf.run(success(input)), /unrecognized failure result/)
	assert.deepEqual(leaf.run(success(7)), success(7))
	assert.deepEqual(leaf.run(success(8)), failure('8'))
	assert.equal(projected, 2)
})

it('matches verified ordered dispatch for short and longer pipelines, including recovery', () => {
	const builder = createBuilder()
		.input<number>()
	const fail = failure('bad')
	const p = builder.transformToResult(n => n ? success(n + 1) : fail)
	const pipelines = [builder, p, p.recover(() => 42), p.recover(() => 42)
		.transform(n => n * 2)]
	for (const pipeline of pipelines) {
		for (const input of [0, 1]) {
			let expected: Result<unknown, unknown> = success(input)
			for (const definition of pipeline.definition.steps)
				expected = verifyResult(getRuntime(definition)!(expected))
			assert.deepEqual(pipeline.execute(input), expected)
		}
	}
	assert.equal(p.execute(0), fail)
	const malformed = builder.transformToResult(() => ({ ok: true }) as never)
	assert.throws(() => malformed.execute(0), /invalid Result/)
	assert.throws(() => malformed.transform(() => 1)
		.execute(0), /invalid Result/)
})

/* eslint-disable no-proto, no-restricted-properties -- Own child role named __proto__ must be an ordinary data property. */
it('keeps synchronous structural child handles fresh, frozen and scoped to projected failure ownership', () => {
	const role = Symbol('other')
	const mapLog: object[] = []
	const handleLog: object[] = []
	const calls: number[] = []
	const child = createBuilder()
		.input<number>()
		.transformToResult((value) => {
			calls.push(value)
			return value < 0 ? failure('child') : success(value + 1)
		})
		.asStep()
	let saved: Failure<string> | undefined
	let parent!: Step<number, number, string>
	const factory = defineStepFactory('test/structural-project', { mode: 'sync' })
		.description('Projected structure')
		.contract<{ input: number, output: number, children: { __proto__: typeof child, [role]: typeof child }, failureOutput: { kind: 'project', error: string } }>()
		.failureOutput('project')
		.implement(({ step }) => () => step({
			children: { ['__proto__']: child, [role]: child },
			execute: (ctx) => {
				const { value, children, success, failWith } = ctx
				assert(Object.isFrozen(children))
				assert.equal(Object.getPrototypeOf(children), Object.prototype)
				assert.deepEqual(Reflect.ownKeys(children), ['__proto__', role])
				mapLog.push(children)
				handleLog.push(children.__proto__, children[role])
				if (value === 10)
					return saved!
				if (value === 11)
					return parent.run({ ok: true, value: -1 })
				const a = children.__proto__(value)
				if (!a.ok) {
					if (value === -2)
						return a
					saved = failWith(a.error)
					return saved
				}
				const b = children[role](a.value)
				return b.ok ? success(b.value) : failWith(b.error)
			},
		}))
		.build()
	parent = factory()
	const incoming = failure('prior')
	assert.equal(parent.run(incoming), incoming)
	assert.deepEqual(calls, [])
	assert.deepEqual(parent.run(success(1)), success(3))
	assert.deepEqual(parent.run(success(-1)), failure('child'))
	for (const value of [10, 11, -2])
		assert.throws(() => parent.run(success(value)), /unrecognized failure result/)
	assert.equal(new Set(mapLog).size, mapLog.length)
	assert.equal(new Set(handleLog).size, handleLog.length)
	assert.deepEqual(calls, [1, 2, -1, -1, -2])
})

it('creates a fresh single computed child role including __proto__', () => {
	const child = createBuilder()
		.input<string>()
		.transform(s => s.toUpperCase())
		.asStep()
	const handles: object[] = []
	const factory = defineStepFactory('test/single-child', { mode: 'sync' })
		.description('Single child')
		.contract<{ input: string, output: string, children: { __proto__: typeof child } }>()
		.implement(({ step }) => () => step({
			children: { ['__proto__']: child },
			execute: ({ value, success, children }) => {
				assert(Object.isFrozen(children))
				assert.equal(Object.getPrototypeOf(children), Object.prototype)
				assert.deepEqual(Reflect.ownKeys(children), ['__proto__'])
				handles.push(children, children.__proto__)
				const result = children.__proto__(value)
				assert(result.ok)
				return success(result.value)
			},
		}))
		.build()
	const step = factory()
	assert.deepEqual(step.run(success('a')), success('A'))
	assert.deepEqual(step.run(success('b')), success('B'))
	assert.equal(new Set(handles).size, 4)
})

/* eslint-enable no-proto, no-restricted-properties */

it('still rejects malformed Results from nested Pipeline and opaque children of structures', () => {
	const v = createBuilder({ array, object })
	const malformed = v.input<unknown>()
		.transformToResult(() => ({ ok: true }) as never)
	const thenable = v.input<unknown>()
		.transformToResult(() => Promise.resolve(success(1)) as never)
	const opaque = malformed.asStep()
	for (const child of [malformed, opaque]) {
		assert.throws(() => v.object({ a: child, b: child })
			.execute({ a: 1, b: 2 }), /invalid Result/)
		assert.throws(() => v.array(child)
			.execute([1]), /invalid Result/)
	}
	assert.throws(() => v.object({ a: thenable, b: thenable })
		.execute({ a: 1, b: 2 }), /thenable in sync/)
	assert.throws(() => v.array(thenable)
		.execute([1]), /thenable in sync/)
})

it('rejects malformed callback Results at every position of synchronous pipelines', () => {
	const builder = createBuilder()
		.input<number>()
	const invalid = { ok: true } as never
	const thenable = Promise.resolve(success(1)) as never
	const own = defineStepFactory('test/malformed-own', { mode: 'sync' })
		.description('Own leaf returning a supplied value')
		.contract<{ input: number, output: number, params: [result: unknown] }>()
		.implement(({ step }) => result => step(() => result as never))
		.build()
	interface Chain { use: (step: Step<number, number, never>) => Chain, execute: (value: number) => unknown }
	const makers: ((result: unknown) => Step<number, number, never>)[] = [
		result => builder.transformToResult(() => result as never)
			.asStep() as Step<number, number, never>,
		result => own(result),
	]
	const ok = builder.transform(n => n + 1)
		.asStep()
	for (const make of makers) {
		for (const [result, message] of [[invalid, /invalid Result/], [thenable, /thenable in sync/]] as const) {
			for (const steps of [[make(result)], [make(result), ok], [ok, make(result)], [ok, ok, make(result)], [make(result), ok, ok]]) {
				let pipeline = builder as unknown as Chain
				for (const step of steps)
					pipeline = pipeline.use(step)
				assert.throws(() => pipeline.execute(1), message)
			}
		}
	}
	const recovered = builder.transformToResult(() => failure('bad'))
		.recoverToResult(() => invalid)
	assert.throws(() => recovered.execute(1), /invalid Result/)
	assert.throws(() => recovered.transform(n => n)
		.execute(1), /invalid Result/)
	const raw = builder.handleResult(() => thenable)
	assert.throws(() => raw.execute(1), /thenable in sync/)
})

it('binds trusted trim and minLength helpers without sharing context with same-named custom leaves', () => {
	const prior = failure('prior')
	const t = trim()
	assert.equal(t.run(prior), prior)
	assert.deepEqual(t.run(success('  a b  ')), success('a b'))
	const min = minLength(3)
	assert.equal(min.run(prior), prior)
	assert.deepEqual(min.run(success('abc')), success('abc'))
	assert.deepEqual(min.run(success('ab')), failure([{ path: [], cause: { code: 'notMinLength', payload: { value: 'ab', minimum: 3, length: 2 } } }]))
	assert.deepEqual(min.forInput<string>()
		.run(success('ab')), min.run(success('ab')))
	const fluent = createBuilder({ string, trim, minLength })
		.string()
		.trim()
		.minLength(3)
	assert.deepEqual(fluent.execute(' abc '), success('abc'))
	assert.deepEqual(fluent.execute(' ab '), failure([{ path: [], cause: { code: 'notMinLength', payload: { value: 'ab', minimum: 3, length: 2 } } }]))
	// Opt-in is by private factory identity, not by operation name.
	const contexts: object[] = []
	const custom = defineStepFactory('trim', { mode: 'sync' })
		.description('Custom trim')
		.contract<{ input: string, output: string }>()
		.implement(({ step }) => () => step((ctx) => {
			contexts.push(ctx, ctx.children, ctx.fail)
			return ctx.success(ctx.value.trim())
		}))
		.build()()
	assert.equal(custom.definition.operation, t.definition.operation)
	assert.deepEqual(custom.run(success(' x ')), success('x'))
	assert.deepEqual(custom.run(success(' y ')), success('y'))
	assert.equal(new Set(contexts).size, contexts.length)
})

it('rejects a trusted structural Result whose ok flag changes after it is read', () => {
	const child = createBuilder()
		.input<number>()
		.transformToResult(value => success(value))
		.asStep()
	let flip = false
	const factory = reuseInternalChildHandles(defineStepFactory('test/trusted-structural', { mode: 'sync' })
		.description('Trusted structure')
		.contract<{ input: number, output: number, children: { a: typeof child, b: typeof child }, failureOutput: { kind: 'project', error: string } }>()
		.failureOutput('project')
		.implement(({ step }) => () => step({
			children: { a: child, b: child },
			execute: ({ value, success }) => {
				if (!flip)
					return success(value)
				let reads = 0
				return { get ok() {
					return reads++ === 0
				}, value, error: 'forged' } as never
			},
		}))
		.build())
	const parent = factory()
	assert.deepEqual(parent.run(success(1)), success(1))
	flip = true
	assert.throws(() => parent.run(success(1)), /unrecognized failure result/)
})

it('checks an own failure code against every declared code and rejects a missing error', () => {
	const factory = defineStepFactory('test/leaf-own-codes', { mode: 'sync' })
		.description('Own leaf with two codes')
		.contract<{ input: number, output: number, failures: { first: void, second: void } }>()
		.failureDocs({ first: { description: 'First' }, second: { description: 'Second' } })
		.implement(({ step }) => () => step((ctx) => {
			if (ctx.value === 0)
				return failure({ code: 'first' })
			if (ctx.value === 1)
				return failure({ code: 'second' })
			if (ctx.value === 2)
				return failure(undefined) as never
			if (ctx.value === 3)
				return failure(null) as never
			if (ctx.value === 4)
				return failure({}) as never
			return ctx.success(ctx.value)
		}))
		.build()
	const p = factory()
	assert.deepEqual(p.run(success(0)), failure({ code: 'first' }))
	assert.deepEqual(p.run(success(1)), failure({ code: 'second' }))
	assert.throws(() => p.run(success(2)), { name: 'TypeError', message: 'undeclared own failure' })
	assert.throws(() => p.run(success(3)), { name: 'TypeError', message: 'undeclared own failure' })
	assert.throws(() => p.run(success(4)), { name: 'TypeError', message: 'undeclared own failure' })
})
