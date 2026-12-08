import type { ErrorOf, Output, Result } from './index'
import type { Issues } from './validation'
import assert from 'node:assert/strict'
import { expectTypeOf, it } from 'vitest'
import { createBuilder, createPipeline, createStepFactory, failure, getImplementationSource, success } from './index'
import { toStandardSchema } from './standard-schema'
import { trim } from './steps'
import { array, literal, minLength, object, string, union } from './validation'

it('literal retains exact configured literal and uses Object.is', () => {
	const s = literal('a')
	expectTypeOf<Output<typeof s>>()
		.toEqualTypeOf<'a'>()
	expectTypeOf<ErrorOf<typeof s>>()
		.toEqualTypeOf<Issues<{ readonly code: 'notLiteral', readonly payload: { value: unknown, expected: 'a' } }>>()
	assert.deepEqual(s.run(success('a')), success('a'))
	assert.deepEqual(s.run(success('b')), failure([{ path: [], cause: { code: 'notLiteral', payload: { value: 'b', expected: 'a' } } }]))
	assert.deepEqual(literal(NaN)
		.run(success(NaN)), success(NaN))
	assert.equal(literal(-0)
		.run(success(0)).ok, false)
})

it('object builds heterogeneous output, preserves symbol keys, and does not retain extras', () => {
	const key = Symbol('key')
	const shape = { name: string(), [key]: literal(true), nested: array(literal(4)) }
	const s = object(shape, 'collect-all')
	expectTypeOf<Output<typeof s>>()
		.toEqualTypeOf<{ name: string, [key]: true, nested: 4[] }>()
	assert.deepEqual(s.run(success({ name: 'hi', [key]: true, nested: [4], extra: 12 })), success({ name: 'hi', [key]: true, nested: [4] }))
	assert.deepEqual(s.run(success({ name: 4, [key]: false, nested: [3] })), failure([
		{ path: ['name'], cause: { code: 'notText', payload: { value: 4 } } },
		{ path: ['nested', 0], cause: { code: 'notLiteral', payload: { value: 3, expected: 4 } } },
		{ path: [key], cause: { code: 'notLiteral', payload: { value: false, expected: true } } },
	]))
	const missing = object({ name: literal(undefined) })
	assert.deepEqual(missing.run(success({})), failure([{ path: ['name'], cause: { code: 'missingKey', payload: { key: 'name' } } }]))
	assert.deepEqual(missing.run(success({ name: undefined })), success({ name: undefined }))
	assert.equal(missing.run(success(Object.create({ name: undefined }))).ok, false)
	assert.equal(object({})
		.run(success(null)).ok, false)
	assert.deepEqual(object({})
		.run(success({ x: 1 })), success({}))
	const proto = object({ ['__proto__']: string() })
	const out = proto.run(success({ ['__proto__']: 'safe' }))
	assert(out.ok)
	assert.equal(Object.getPrototypeOf(out.value), Object.prototype)
	assert.equal(Object.hasOwn(out.value, '__proto__'), true)
	assert.equal(Object.getOwnPropertyDescriptor(out.value, '__proto__')?.value, 'safe')
	assert.equal(s.definition.children.length, 3)
})

it('union keeps branch provenance separate from data paths, stops at first success', () => {
	const u = union([literal('a'), object({ name: string() })])
	expectTypeOf<Output<typeof u>>()
		.toEqualTypeOf<'a' | { name: string }>()
	assert.deepEqual(u.run(success({ name: 'ok' })), success({ name: 'ok' }))
	assert.deepEqual(u.run(success({ name: 1 })), failure([
		{ path: [], cause: { code: 'notLiteral', payload: { value: { name: 1 }, expected: 'a' } }, provenance: [{ kind: 'union', branchIndex: 0 }] },
		{ path: ['name'], cause: { code: 'notText', payload: { value: 1 } }, provenance: [{ kind: 'union', branchIndex: 1 }] },
	]))
	const stop = createStepFactory('stop', { mode: 'sync' })
		.description('Throw if executed')
		.interfaces<{ input: unknown, output: never }>()
		.implement(({ step }) => () => step(() => {
			throw new Error('not short-circuited')
		}))
		.done()
	assert.deepEqual(union([literal('a'), stop()])
		.run(success('a')), success('a'))
	assert.throws(() => union([] as any), /nonempty/)
	assert.throws(() => union(Object.assign([], { length: 2 }) as any), /dense/)
	assert.deepEqual(u.definition.failures, [])
	const nested = union([union([literal(1), literal(2)]), literal(3)])
	const r = nested.run(success(0))
	assert(!r.ok)
	assert.deepEqual(r.error[1]?.provenance, [{ kind: 'union', branchIndex: 0 }, { kind: 'union', branchIndex: 1 }])
})

it('definition snapshots metadata, source is opt-in, builder is immutable', () => {
	const docs = { bad: { description: 'Original' } }
	const contract = createStepFactory('check', { mode: 'sync' })
		.description('Check description')
		.interfaces<{ input: string, output: string, failures: { bad: void } }>()
		.failures(docs)
	docs.bad.description = 'changed'
	const s = contract.implement(({ step }) => () => step(({ value, success }) => success(value)))
		.done()()
	assert.equal(s.definition.description, 'Check description')
	assert.equal(s.definition.failureDocs?.bad?.description, 'Original')
	assert(Object.isFrozen(s.definition.failureDocs?.bad))
	assert.match(getImplementationSource(s.definition)?.execute ?? '', /success/)
	const a = createBuilder({ mode: 'sync' })
		.input<string>()
	const b = a.use(trim())
	assert(Object.isFrozen(a))
	assert.equal(a.definition.steps.length, 0)
	assert.equal(b.definition.steps.length, 1)
	assert.deepEqual(b.execute('  a '), success('a'))
})

it('functional and fluent consumption, Standard Schema integration', () => {
	const p = createPipeline({ mode: 'sync', steps: [string(), trim(), minLength(3)] })
	const b = createBuilder({ mode: 'sync', methods: { string, trim, minLength } })
		.input()
		.string()
		.trim()
		.minLength(3)
	expectTypeOf<ReturnType<typeof p.execute>>()
		.toEqualTypeOf<ReturnType<typeof b.execute>>()
	assert.deepEqual(p.execute(' ab '), b.execute(' ab '))
	const schema = toStandardSchema(p, i => i.cause.code)
	assert.deepEqual(schema['~standard'].validate(' abc '), { value: 'abc' })
	assert.deepEqual(schema['~standard'].validate(' a '), { issues: [{ message: 'notMinLength', path: [] }] })
	expectTypeOf<ReturnType<typeof p.execute>>()
		.toExtend<Result<string, unknown>>()
})

it('validates metadata and refuses unsafe union mode composition', () => {
	const dynamicMode: 'sync' | 'async' = Math.random() > 0.5 ? 'sync' : 'async'
	const step = createStepFactory('async', { mode: 'async' })
		.description('Async')
		.interfaces<{ input: string, output: string }>()
		.implement(({ step }) => () => step(async ({ value, success }) => success(value)))
		.done()()
	const phase = createStepFactory('optional', { mode: 'sync' })
		.description('Optional code')
		.interfaces<{ input: string, output: string, failures: { empty?: void } }>()
	const configured = phase.failures({ empty: { description: 'Empty' } })
		.implement(({ step }) => () => step(({ value, success, fail }) => value ? success(value) : fail('empty')))
		.done()()
	assert.deepEqual(configured.run(success('')), failure({ code: 'empty' }))
	if (false) {
		// @ts-expect-error a potentially synchronous pipeline may not accept async steps
		createPipeline({ mode: dynamicMode, steps: [step] })
		// @ts-expect-error an optional property is still a declared failure code requiring docs
		phase.failures({})
	}
})
