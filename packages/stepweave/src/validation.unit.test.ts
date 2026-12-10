/* eslint-disable style/newline-per-chained-call -- Negative type contracts keep each diagnostic on its asserted line. */
import type { Bound, Configured, Dependent, ErrorOf, Generic, Output, Own, Result, Step } from './index'
import type { Issues, ValidationContract } from './validation'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { failure, success } from './index'
import { createPipeline } from './internal/pipeline'
import { visitIndexed } from './internal/visit'
import { defineValidationStepFactory, flattenIssues, prependPath } from './validation'

it('validation-test contracts', async () => {
	type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
	type Check<T extends true> = T
	interface NotText { notText: { value: unknown } }
	interface Text extends ValidationContract { input: unknown, output: string, failures: NotText }
	const string = defineValidationStepFactory('string', { mode: 'sync' })
		.description('String')
		.contract<Text>()
		.failureDocs({ notText: { description: 'Expected string' } })
		.implement(({ step }) => () => step(({ value, success, fail }) => typeof value === 'string' ? success(value) : fail('notText', { value })))
		.build()
	type _A = Check<Eq<ErrorOf<ReturnType<typeof string>>, Issues<Own<NotText>>>>
	assert.deepEqual(string()
		.run(success(1)), failure([{ path: [], cause: { code: 'notText', payload: { value: 1 } } }]))
	interface NotArray { notArray: { value: unknown } }
	// eslint-disable-next-line ts/consistent-type-definitions -- Record-compatible closed property map.
	type Kids<O, E> = { item: Step<unknown, O, Issues<E>> }
	interface ArrayContract extends ValidationContract, Generic<{ O: unknown, E: unknown }> {
		input: unknown
		output: this['generics']['O'][]
		failures: NotArray
		children: Kids<this['generics']['O'], this['generics']['E']>
		factory: <O, E>(item: Step<unknown, O, Issues<E>>, policy?: 'collect-all' | 'fail-fast') => Configured<Bound<ArrayContract, { O: O, E: E }>, 'sync'>
	}
	const array = defineValidationStepFactory('array', { mode: 'sync' })
		.description('Array')
		.contract<ArrayContract>()
		.failureDocs({ notArray: { description: 'Expected array' } })
		.implement(({ step }) => <O, E>(item: Step<unknown, O, Issues<E>>, policy: 'fail-fast' | 'collect-all' = 'fail-fast') => step<{ O: O, E: E }>({
			children: { item },
			execute: ({ value, success, fail, failWith, children }) => {
				if (!Array.isArray(value))
					return fail('notArray', { value })
				const out: O[] = []
				const r = visitIndexed(value.length, (index) => {
					const child = children.item(value[index])
					if (!child.ok)
						return failure(prependPath(index, child.error))
					out.push(child.value)
					return { ok: true, value: undefined } as const
				}, policy)
				return r.ok ? success(out) : failWith(flattenIssues(r.error))
			},
		}))
		.build()
	const a = array(string(), 'collect-all')
	const nested = array(a, 'collect-all')
	type _B = Check<Eq<ErrorOf<typeof a>, Issues<Own<NotArray> | Own<NotText>>>>
	type _C = Check<Eq<ErrorOf<typeof nested>, Issues<Own<NotArray> | Own<NotText>>>>
	type _D = Check<Eq<Output<typeof nested>, string[][]>>
	assert.deepEqual(nested.run(success([[1, 2], null])), failure([{ path: [0, 0], cause: { code: 'notText', payload: { value: 1 } } }, { path: [0, 1], cause: { code: 'notText', payload: { value: 2 } } }, { path: [1], cause: { code: 'notArray', payload: { value: null } } }]))
	interface MinFailure<T> { tooShort: { value: T, minimum: number } }
	interface Min extends ValidationContract, Dependent { params: [minimum: number], input: { length: number }, output: this['currentInput'], failures: MinFailure<this['currentInput']> }
	const minLength = defineValidationStepFactory('minLength', { mode: 'sync' })
		.description('Min')
		.contract<Min>()
		.failureDocs({ tooShort: { description: 'Too short' } })
		.dependent()
		.implement(({ step }) => minimum => step(({ value, success, fail }) => value.length >= minimum ? success(value) : fail('tooShort', { value, minimum })))
		.build()
	const direct = minLength(3)
		.run(success([1, 2] as const))
	type _E = Check<Eq<typeof direct, Result<readonly [1, 2], Issues<Own<MinFailure<readonly [1, 2]>>>>>>
	assert.deepEqual(direct, failure([{ path: [], cause: { code: 'tooShort', payload: { value: [1, 2], minimum: 3 } } }]))
	const p = createPipeline({ mode: 'sync', steps: [string(), minLength(3)] })
	type _F = Check<Eq<ReturnType<typeof p.execute>, Result<string, Issues<Own<NotText>> | Issues<Own<MinFailure<string>>>>>>
	assert.deepEqual(p.execute('ab'), failure([{ path: [], cause: { code: 'tooShort', payload: { value: 'ab', minimum: 3 } } }]))
	const noFail = defineValidationStepFactory('identity', { mode: 'sync' })
		.description('Identity')
		.contract<{ input: string, output: string } & ValidationContract>()
		.implement(({ step }) => () => step(({ value, success }) => success(value)))
		.build()
	assert.deepEqual(noFail()
		.run(success('x')), success('x'))
	if (false) {
		// @ts-expect-error nonempty list may not be empty
		defineValidationStepFactory('bad', { mode: 'sync' }).description('Bad').contract<Text>().failureDocs({ notText: { description: 'Bad' } }).implement(({ step }) => () => step(({ failWith }) => failWith([])))
		// @ts-expect-error no undeclared code
		defineValidationStepFactory('bad', { mode: 'sync' }).description('Bad').contract<Text>().failureDocs({ notText: { description: 'Bad' } }).implement(({ step }) => () => step(({ fail }) => fail('other', {})))
	}
	type _G = Check<Eq<ErrorOf<ReturnType<typeof noFail>>, never>>
	const _plain = defineValidationStepFactory('p', { mode: 'sync' })
		.description('No fail')
		.contract<{ input: unknown, output: string } & ValidationContract>()
		.implement(({ step }) => () => step(({ success }) => success('x')))
		.build()
	type _H = Check<Eq<ReturnType<ReturnType<typeof _plain>['run']>, Result<string, unknown>>>
	if (false) {
		// @ts-expect-error nonvalidation failure child cannot be silently discarded
		defineValidationStepFactory('bad', { mode: 'sync' }).description('Bad').contract<{ input: unknown, output: string, children: { item: Step<unknown, string, 'bad'> } } & ValidationContract>()
		// @ts-expect-error projection must agree with actual own cause contract
		defineValidationStepFactory('bad', { mode: 'sync' }).description('Bad').contract<{ input: unknown, output: string, failures: NotText, failureOutput: { kind: 'project', error: never } }>()
	}
})
