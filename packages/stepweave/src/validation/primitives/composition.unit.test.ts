import type { ErrorOf, Output, Result } from '../../index'
import type { Issues } from '../../validation'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, createPipeline, failure, success } from '../../index'
import { toStandardSchema } from '../../standard-schema'
import { array, literal, never, number, object, union, unknown } from '../../validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
interface Cause<K extends string> { readonly code: K, readonly payload: { value: unknown } }

it('never composes without executing later success callbacks', () => {
	const step = never()
	const items = array(step)
	const branches = union([step, number()])
	const impossible = union([step, step])
	const shape = object({ value: step })
	const builder = createBuilder({ mode: 'sync', methods: { never } })
		.input()
		.never()
	const pipeline = createPipeline({ mode: 'sync', steps: [step] })
	const recovered = builder.recover(() => 'fallback' as const)
	type _Direct = Check<Eq<ReturnType<typeof pipeline.execute>, Result<never, Issues<Cause<'neverAccepted'>>>>>
	type _Fluent = Check<Eq<ReturnType<typeof builder.execute>, Result<never, Issues<Cause<'neverAccepted'>>>>>
	type _Items = Check<Eq<Output<typeof items>, never[]>>
	type _Branches = Check<Eq<Output<typeof branches>, number>>
	type _BranchErrors = Check<Eq<ErrorOf<typeof branches>, Issues<Cause<'neverAccepted'> | Cause<'notNumber'>>>>
	type _Impossible = Check<Eq<Output<typeof impossible>, never>>
	type _Shape = Check<Eq<Output<typeof shape>, { value: never }>>
	type _Recovered = Check<Eq<ReturnType<typeof recovered.execute>, Result<'fallback', never>>>
	assert.deepEqual(items.run(success([])), success([]))
	assert.deepEqual(items.run(success([0])), failure([{ path: [0], cause: { code: 'neverAccepted', payload: { value: 0 } } }]))
	assert.deepEqual(shape.run(success({ value: null })), failure([{ path: ['value'], cause: { code: 'neverAccepted', payload: { value: null } } }]))
	assert.deepEqual(branches.run(success(1)), success(1))
	assert.deepEqual(branches.run(success('x')), failure([
		{ path: [], cause: { code: 'neverAccepted', payload: { value: 'x' } }, provenance: [{ kind: 'union', branchIndex: 0 }] },
		{ path: [], cause: { code: 'notNumber', payload: { value: 'x' } }, provenance: [{ kind: 'union', branchIndex: 1 }] },
	]))
	assert.deepEqual(impossible.run(success(0)), failure([
		{ path: [], cause: { code: 'neverAccepted', payload: { value: 0 } }, provenance: [{ kind: 'union', branchIndex: 0 }] },
		{ path: [], cause: { code: 'neverAccepted', payload: { value: 0 } }, provenance: [{ kind: 'union', branchIndex: 1 }] },
	]))
	assert.deepEqual(step.run(failure('prior')), failure('prior'))
	assert.deepEqual(recovered.execute(1), success('fallback'))
	assert.deepEqual(builder.transform(() => {
		throw new Error('must not run')
	})
		.execute(0), pipeline.execute(0))
})

it('no-failure children preserve the own array failure type', () => {
	const step = unknown()
	const identity = createBuilder({ mode: 'sync' })
		.input<unknown>()
		.asStep()
	const items = array(step)
	const identityItems = array(identity)
	const explicit = array<unknown, never>(step)
	const failing = array(number())
	const fluent = createBuilder({ mode: 'sync', methods: { array, unknown } })
	const unrestricted = fluent.input()
		.array(step)
	const unrestrictedRoot = fluent.input()
		.unknown()
	const restricted = fluent.input()
		.array(number())
	type _Items = Check<Eq<Output<typeof items>, unknown[]>>
	type _Error = Check<Eq<ErrorOf<typeof items>, Issues<Cause<'notArray'>>>>
	type _Identity = Check<Eq<ErrorOf<typeof identityItems>, Issues<Cause<'notArray'>>>>
	type _Explicit = Check<Eq<ErrorOf<typeof explicit>, Issues<Cause<'notArray'>>>>
	type _Failing = Check<Eq<ErrorOf<typeof failing>, Issues<Cause<'notArray'> | Cause<'notNumber'>>>>
	type _Fluent = Check<Eq<ReturnType<typeof unrestricted.execute>, Result<unknown[], Issues<Cause<'notArray'>>>>>
	type _FluentRoot = Check<Eq<ReturnType<typeof unrestrictedRoot.execute>, Result<unknown, never>>>
	type _FluentFailing = Check<Eq<ReturnType<typeof restricted.execute>, Result<number[], Issues<Cause<'notArray'> | Cause<'notNumber'>>>>>
	const value = { a: 1 }
	assert.deepEqual(items.run(success([value])), success([value]))
	assert.deepEqual(identityItems.run(success([value])), success([value]))
	assert.deepEqual(explicit.run(success([value])), success([value]))
	assert.deepEqual(failing.run(success([1])), success([1]))
	assert.deepEqual(unrestrictedRoot.execute(value), success(value))
	assert.deepEqual(unrestricted.execute(null), failure([{ path: [], cause: { code: 'notArray', payload: { value: null } } }]))
	assert.deepEqual(restricted.execute(['1']), failure([{ path: [0], cause: { code: 'notNumber', payload: { value: '1' } } }]))
})

it('unknown accepts arbitrary children and interoperates with Standard Schema', () => {
	const step = unknown()
	const shape = object({ value: step })
	const branches = union([step, number()])
	const unrestricted = union([step, step])
	const pipeline = createPipeline({ mode: 'sync', steps: [step] })
	type _Shape = Check<Eq<Output<typeof shape>, { value: unknown }>>
	type _ShapeError = Check<Eq<ErrorOf<typeof shape>, Issues<Cause<'notObject'> | { readonly code: 'missingKey', readonly payload: { key: PropertyKey } }>>>
	type _Branches = Check<Eq<Output<typeof branches>, unknown>>
	type _BranchError = Check<Eq<ErrorOf<typeof branches>, Issues<Cause<'notNumber'>>>>
	type _Unrestricted = Check<Eq<ErrorOf<typeof unrestricted>, never>>
	const value = { a: 1 }
	assert.deepEqual(shape.run(success({ value })), success({ value }))
	assert.deepEqual(branches.run(success(value)), success(value))
	assert.deepEqual(unrestricted.run(success(value)), success(value))
	assert.deepEqual(toStandardSchema(pipeline, () => {
		throw new Error('must not format')
	})['~standard'].validate(value), { value })
})

it('null and undefined remain exact literal contracts', () => {
	const nullStep = literal(null)
	const undefinedStep = literal(undefined)
	type _Null = Check<Eq<Output<typeof nullStep>, null>>
	type _Undefined = Check<Eq<Output<typeof undefinedStep>, undefined>>
	assert.deepEqual(nullStep.definition.params, [null])
	assert.deepEqual(undefinedStep.definition.params, [undefined])
	assert.deepEqual(nullStep.run(success(null)), success(null))
	assert.deepEqual(undefinedStep.run(success(undefined)), success(undefined))
	assert.deepEqual(nullStep.run(success(undefined)), failure([{ path: [], cause: { code: 'notLiteral', payload: { value: undefined, expected: null } } }]))
	assert.deepEqual(undefinedStep.run(success(null)), failure([{ path: [], cause: { code: 'notLiteral', payload: { value: null, expected: undefined } } }]))
})
