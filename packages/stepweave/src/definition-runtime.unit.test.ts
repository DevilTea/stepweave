import type { Result } from './index'
import type { ValidationContract } from './validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, defineStepFactory, getImplementationSource, success } from './index'
import { bindInternalLeafHelpers, getOperationIdentity, getRuntime, verifyResult } from './internal/core'
import { transform } from './internal/inline'
import { createPipeline } from './internal/pipeline'
import { recursive } from './steps'
import { array, literal, minLength, object, string, union } from './validation'
import { defineValidationStepFactory } from './validation-authoring'

it('resolves owned runtime from configured definitions without pipeline construction', () => {
	const item = string()
	assert.equal(getRuntime(item.definition), item.run)
	const dep = minLength(2)
	const specialized = dep.forInput<string>()
	assert.equal(getRuntime(dep.definition), specialized.run)
	assert.equal(createPipeline({ mode: 'sync', steps: [item, specialized] })
		.execute('abc').ok, true)
	const composite = object({ tags: array(union([item, literal('hello')])) })
	function walk(s: typeof composite.definition) {
		assert.ok(getRuntime(s))
		assert.ok(getOperationIdentity(s))
		for (const c of s.children) {
			if (!('kind' in c.definition))
				walk(c.definition)
		}
	}
	walk(composite.definition)
	const p = createPipeline({ mode: 'sync', steps: [composite] })
	const input = { tags: ['a'] }
	let r: unknown = success(input)
	for (const d of p.definition.steps)r = verifyResult(getRuntime(d)!(r as never))
	assert.deepEqual(r, p.execute(input))
	const st = p.asStep()
	assert.equal(getRuntime(st.definition), st.run)
	assert.deepEqual(createPipeline({ mode: 'sync', steps: [st] })
		.execute(input), p.execute(input))
	const inline = transform((x: number) => x + 1)
	assert.equal(getRuntime(inline.definition), inline.run)
	assert.equal(getOperationIdentity(transform), getOperationIdentity(inline.definition))
	assert.equal(getOperationIdentity(st.definition), getOperationIdentity(p.asStep().definition))
})
it('rejects foreign and copied steps in every composition boundary', () => {
	const step = string()
	const foreign = { ...step, run: () => success(123) } as unknown as typeof step
	assert.throws(() => createPipeline({ mode: 'sync', steps: [foreign] }), /unowned configured Step/)
	assert.throws(() => createBuilder()
		.input()
		.use(foreign), /unowned configured Step/)
	assert.throws(() => array(foreign), /unowned configured Step/)
	assert.throws(() => object({ x: foreign }), /unowned configured Step/)
	assert.throws(() => union([foreign]), /unowned configured Step/)
	assert.throws(() => createPipeline({ mode: 'sync', steps: [{ ...step }] }), /unowned configured Step/)
	assert.equal(getOperationIdentity({ ...step.definition }), undefined)
	assert.equal(getRuntime({ ...step.definition }), undefined)
	assert.deepEqual(step.run(success('abc')), success('abc'))
})
it('distinguishes factory family and configured node identity, including namesakes and views', () => {
	const base = defineStepFactory('string', { mode: 'sync' })
		.description('String')
		.contract<{ input: unknown, output: number }>()
		.implement(({ step }) => () => step(({ success }) => success(42)))
		.build()
	const first = string()
	const second = string()
	assert.notEqual(first.definition, second.definition)
	assert.equal(getOperationIdentity(first.definition), getOperationIdentity(second.definition))
	assert.equal(getOperationIdentity(first.definition), getOperationIdentity(string))
	assert.notEqual(getOperationIdentity(base), getOperationIdentity(string))
	assert.notEqual(getOperationIdentity(base().definition), getOperationIdentity(string))
	const dep = minLength(2)
	assert.equal(getOperationIdentity(dep.definition), getOperationIdentity(dep.forInput<string>().definition))
	const c = defineStepFactory('overloaded', { mode: 'sync' })
		.description('Case')
		.contract<{ cases: { text: { input: string, output: string }, number: { input: number, output: number } } }>()
		.cases({ text: { match: x => typeof x === 'string' }, number: { match: x => typeof x === 'number' } })
		.implement(({ step }) => () => step({ text: ({ value, success }) => success(value), number: ({ value, success }) => success(value + 1) }))
		.build()
	const configured = c()
	const unionView = configured.asUnion()
	const selected = configured.case('number')
	assert.equal(configured.definition, unionView.definition)
	assert.notEqual(configured.definition, selected.definition)
	assert.equal(getOperationIdentity(configured.definition), getOperationIdentity(selected.definition))
	assert.equal(getOperationIdentity(c), getOperationIdentity(selected.definition))
	assert.deepEqual(createPipeline({ mode: 'sync', steps: [selected] })
		.execute(1), success(2))
	assert.deepEqual(createPipeline({ mode: 'sync', steps: [unionView] })
		.execute('a'), success('a'))
})
it('supports empty builders', () => assert.deepEqual(createBuilder()
	.input<number>()
	.execute(4), success(4)))

it('reads implementation sources for factory, case, inline and Pipeline definitions', () => {
	const own = defineStepFactory('sourced', { mode: 'sync' })
		.description('Sourced')
		.contract<{ input: string, output: string }>()
		.implement(({ step }) => () => step(({ value, success }) => success(`${value}-own-marker`)))
		.build()()
	const ownSource = getImplementationSource(own.definition)
	assert.deepEqual(Object.keys(ownSource ?? {}), ['execute'])
	assert.match(ownSource?.execute ?? '', /own-marker/)
	assert(Object.isFrozen(ownSource))
	assert.notEqual(getImplementationSource(own.definition), ownSource)
	const cases = defineStepFactory('sourcedCases', { mode: 'sync' })
		.description('Sourced cases')
		.contract<{ cases: { text: { input: string, output: string }, number: { input: number, output: number } } }>()
		.cases({ text: { match: x => typeof x === 'string' }, number: { match: x => typeof x === 'number' } })
		.implement(({ step }) => () => step({ text: ({ value, success }) => success(`${value}-text-marker`), number: ({ value, success }) => success(value + 7) }))
		.build()()
	const unionSource = getImplementationSource(cases.asUnion().definition)
	assert.deepEqual(Object.keys(unionSource ?? {}), ['text', 'number'])
	assert.match(unionSource?.text ?? '', /text-marker/)
	assert.match(unionSource?.number ?? '', /\+ 7/)
	const selectedSource = getImplementationSource(cases.case('text').definition)
	assert.deepEqual(Object.keys(selectedSource ?? {}), ['execute'])
	assert.match(selectedSource?.execute ?? '', /text-marker/)
	const inline = transform((value: string) => `${value}-inline-marker`)
	assert.match(getImplementationSource(inline.definition)?.execute ?? '', /inline-marker/)
	const pipeline = createPipeline({ mode: 'sync', steps: [own, inline] })
	assert.equal(getImplementationSource(pipeline.asStep().definition), undefined)
	assert.equal(typeof getImplementationSource(string().definition)?.execute, 'string')
})

it('keeps runtime records private to Definitions built here', () => {
	const cases = defineStepFactory('slottedCases', { mode: 'sync' })
		.description('Slotted cases')
		.contract<{ cases: { text: { input: string, output: string }, number: { input: number, output: number } } }>()
		.cases({ text: { match: x => typeof x === 'string' }, number: { match: x => typeof x === 'number' } })
		.implement(({ step }) => () => step({ text: ({ value, success }) => success(value), number: ({ value, success }) => success(value) }))
		.build()()
	const body = createBuilder({ string })
	const pipelineStep = createPipeline({ mode: 'sync', steps: [string()] })
		.asStep()
	const recursiveStep = recursive<string, unknown>(() => body.input()
		.string())
	const steps = [string(), minLength(2), cases, cases.case('text'), transform((value: string) => value), pipelineStep, recursiveStep]
	for (const step of steps) {
		const definition = step.definition
		assert(Object.isFrozen(definition))
		assert.deepEqual(Reflect.ownKeys(definition), Object.keys(definition))
		assert.equal(getRuntime(definition), step.run)
		assert.equal(typeof getOperationIdentity(definition), 'symbol')
		let traps = 0
		const proxy = new Proxy(definition, { get: (target, key, receiver) => {
			traps++
			return Reflect.get(target, key, receiver)
		}, has: (target, key) => {
			traps++
			return Reflect.has(target, key)
		} })
		for (const copy of [proxy, Object.create(definition), { ...definition }]) {
			assert.equal(getRuntime(copy), undefined)
			assert.equal(getOperationIdentity(copy), undefined)
			assert.equal(getImplementationSource(copy), undefined)
		}
		assert.equal(traps, 0)
	}
	const step = string()
	const copied = { ...step, definition: { ...step.definition } } as unknown as typeof step
	assert.throws(() => createPipeline({ mode: 'sync', steps: [copied] }), /unowned configured Step/)
})

it('recognizes only Steps configured here, not proxies, heirs or primitives', () => {
	const cases = defineStepFactory('brandedCases', { mode: 'sync' })
		.description('Branded cases')
		.contract<{ cases: { text: { input: string, output: string }, number: { input: number, output: number } } }>()
		.cases({ text: { match: x => typeof x === 'string' }, number: { match: x => typeof x === 'number' } })
		.implement(({ step }) => () => step({ text: ({ value, success }) => success(value), number: ({ value, success }) => success(value) }))
		.build()()
	const dependent = minLength(2)
	assert.equal(cases.asUnion(), cases.asUnion())
	assert.equal(dependent.forInput<string>(), dependent.forInput<string>())
	const pipelineStep = createPipeline({ mode: 'sync', steps: [string()] })
		.asStep()
	const recursiveStep = recursive<string, unknown>(() => createBuilder({ string })
		.input()
		.string())
	const accept = (step: object) => createPipeline({ mode: 'sync', steps: [step as ReturnType<typeof string>] })
	const steps: object[] = [string(), dependent, dependent.forInput<string>(), cases, cases.asUnion(), cases.case('text'), transform((value: string) => value), pipelineStep, recursiveStep]
	for (const step of steps) {
		assert(Object.isFrozen(step))
		assert.deepEqual(Reflect.ownKeys(step), Object.keys(step))
		assert.doesNotThrow(() => accept(step))
		let traps = 0
		const proxy = new Proxy(step, { get: (target, key, receiver) => {
			traps++
			return Reflect.get(target, key, receiver)
		} })
		assert.throws(() => accept(proxy), /unowned configured Step/)
		assert.throws(() => array(Object.create(step)), /unowned configured Step/)
		assert.equal(traps, 0)
	}
	assert.deepEqual(Reflect.ownKeys(string()), ['mode', 'channel', 'retainFailure', 'definition', 'run'])
	assert.throws(() => accept(1 as never), TypeError)
	assert.throws(() => array(undefined as never), TypeError)
})

it('runs a first bound leaf once and returns what its run returns', () => {
	let calls = 0
	interface CountedText extends ValidationContract { input: unknown, output: string, failures: { notText: { value: unknown } } }
	const countedText = bindInternalLeafHelpers(defineValidationStepFactory('counted-text', { mode: 'sync' })
		.description('Counted text')
		.contract<CountedText>()
		.failureDocs({ notText: { description: 'Expected string' } })
		.implement(({ step }) => () => step(({ value, success, fail }) => {
			calls++
			return typeof value === 'string' ? success(value) : fail('notText', { value })
		}))
		.build())
	const countedTrim = bindInternalLeafHelpers(defineStepFactory('counted-trim', { mode: 'sync' })
		.description('Counted trim')
		.contract<{ input: string, output: string }>()
		.implement(({ step }) => () => step(({ value, success }) => {
			calls++
			return success(value.trim())
		}))
		.build())
	const text = countedText()
	const trimmed = countedTrim()
	const atLeastOne = minLength(1)
		.forInput<string>()
	const runAll = (steps: readonly { run: (r: Result<any, any>) => unknown }[], input: unknown) => steps.reduce<unknown>((r, s) => r && typeof r === 'object' && 'ok' in r ? s.run(r as Result<any, any>) : r, success(input))
	const cases = [
		{ pipeline: createPipeline({ mode: 'sync', steps: [text] }), steps: [text], inputs: ['a', 1], calls: [1, 1] },
		{ pipeline: createPipeline({ mode: 'sync', steps: [text, atLeastOne] }), steps: [text, atLeastOne], inputs: ['a', '', 1], calls: [1, 1, 1] },
		{ pipeline: createPipeline({ mode: 'sync', steps: [trimmed] }), steps: [trimmed], inputs: [' a '], calls: [1] },
		{ pipeline: createPipeline({ mode: 'sync', steps: [trimmed, atLeastOne] }), steps: [trimmed, atLeastOne], inputs: [' a ', '  '], calls: [1, 1] },
		{ pipeline: createPipeline({ mode: 'sync', steps: [text, trimmed] }), steps: [text, trimmed], inputs: [' a ', 1], calls: [2, 1] },
		{ pipeline: createPipeline({ mode: 'sync', steps: [text, trimmed, atLeastOne] }), steps: [text, trimmed, atLeastOne], inputs: [' a ', '  ', 1], calls: [2, 2, 1] },
	]
	for (const { pipeline, steps, inputs, calls: expected } of cases) {
		inputs.forEach((input, index) => {
			calls = 0
			const result = pipeline.execute(input as never)
			assert.equal(calls, expected[index])
			calls = 0
			assert.deepEqual(result, runAll(steps, input))
			assert.equal(calls, expected[index])
			assert.equal(verifyResult(result), result)
			assert.notEqual(pipeline.execute(input as never), result)
		})
	}
})
