import type { StandardSchemaV1 } from '@standard-schema/spec'
import type { ValidationContract } from './validation'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createPipeline, createStepFactory } from './index'
import { toStandardSchema } from './standard-schema'
import { createValidationStepFactory, prependPath } from './validation'

it('standard-test contracts', async () => {
	type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
	type Check<T extends true> = T
	interface NotText { notText: { value: unknown } }
	interface Text extends ValidationContract { input: unknown, output: string, failures: NotText }
	const text = createValidationStepFactory('text', { mode: 'sync' })
		.description('Text')
		.interfaces<Text>()
		.failures({ notText: { description: 'Not text' } })
		.implement(({ step }) => () => step(({ value, success, fail }) => typeof value === 'string' ? success(value) : fail('notText', { value })))
		.done()
	const trim = createStepFactory('trim', { mode: 'sync' })
		.description('Trim')
		.interfaces<{ input: string, output: string }>()
		.implement(({ step }) => () => step(({ value, success }) => success(value.trim())))
		.done()
	const p = createPipeline({ mode: 'sync', steps: [text(), trim()] })
	const schema = toStandardSchema(p, (issue, options) => String(options?.libraryOptions?.message ?? issue.cause.code))
	const check: StandardSchemaV1<unknown, string> = schema
	type _A = Check<Eq<StandardSchemaV1.InferInput<typeof schema>, unknown>>
	type _B = Check<Eq<StandardSchemaV1.InferOutput<typeof schema>, string>>
	const ok = schema['~standard'].validate('  A ')
	type _C = Check<Eq<typeof ok, StandardSchemaV1.Result<string>>>
	assert.deepEqual(ok, { value: 'A' })
	assert.equal(Object.hasOwn(ok, 'issues'), false)
	const bad = schema['~standard'].validate(1, { libraryOptions: { message: 'Expected text' } })
	assert.deepEqual(bad, { issues: [{ message: 'Expected text', path: [] }] })
	assert.equal(Object.hasOwn(bad, 'value'), false)
	assert.equal(Object.hasOwn(schema['~standard'], 'types'), false)
	assert.equal(schema['~standard'].vendor, 'stepweave')
	assert.equal(schema['~standard'].version, 1)
	const formatThrows = toStandardSchema(p, () => {
		throw new Error('formatter error')
	})
	assert.throws(() => formatThrows['~standard'].validate(1), /formatter error/)
	const pathKey = Symbol('secret')
	interface NotObject { notObject: void }
	interface Obj extends ValidationContract { input: unknown, output: string, children: { item: ReturnType<typeof text> }, failures: NotObject }
	const obj = createValidationStepFactory('object', { mode: 'sync' })
		.description('Object')
		.interfaces<Obj>()
		.failures({ notObject: { description: 'Not object' } })
		.implement(({ step }) => () => step({ children: { item: text() }, execute: ({ value, children, fail, success, failWith }) => {
			if (typeof value !== 'object' || value === null)
				return fail('notObject')
			const child = children.item(Reflect.get(value, pathKey))
			return child.ok ? success(child.value) : failWith(prependPath(pathKey, child.error))
		} }))
		.done()
	const nested = toStandardSchema(createPipeline({ mode: 'sync', steps: [obj(), trim()] }), i => i.cause.code)
	assert.deepEqual(nested['~standard'].validate({ [pathKey]: 1 }), { issues: [{ message: 'notText', path: [pathKey] }] })
	const aText = createValidationStepFactory('asyncText', { mode: 'async' })
		.description('Async text')
		.interfaces<Text>()
		.failures({ notText: { description: 'Not text' } })
		.implement(({ step }) => () => step(async ({ value, success, fail }) => {
			await Promise.resolve()
			if (value === 'throw')
				throw new Error('async error')
			return typeof value === 'string' ? success(value) : fail('notText', { value })
		}))
		.done()
	const asyncSchema = toStandardSchema(createPipeline({ mode: 'async', steps: [aText(), trim()] }), i => i.cause.code)
	const result = asyncSchema['~standard'].validate(' b ')
	type _D = Check<Eq<typeof result, Promise<StandardSchemaV1.Result<string>>>>
	async function test() {
		assert.ok(result instanceof Promise)
		assert.deepEqual(await result, { value: 'b' })
		assert.deepEqual(await asyncSchema['~standard'].validate(42), { issues: [{ message: 'notText', path: [] }] })
		await assert.rejects(() => asyncSchema['~standard'].validate('throw'), /async error/)
		// A realistic structural consumer awaits either mode.
		async function consume<T>(schema: StandardSchemaV1<unknown, T>, value: unknown) {
			return await schema['~standard'].validate(value)
		}
		assert.deepEqual(await consume(check, ' hi '), { value: 'hi' })
		assert.deepEqual(await consume(asyncSchema, 1), { issues: [{ message: 'notText', path: [] }] })
	}
	await test()
	if (false) {
		// @ts-expect-error a string-only pipeline is not a real unknown-input validation boundary
		toStandardSchema(createPipeline({ mode: 'sync', steps: [trim()] }), () => '')
	}
})
