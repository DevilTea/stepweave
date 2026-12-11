import type { Failure, Result, Step } from './index'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, defineStepFactory, failure, success } from './index'
import { getRuntime, verifyResult } from './internal/core'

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
	const factory = defineStepFactory('test/leaf-project', { mode: 'sync' })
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
