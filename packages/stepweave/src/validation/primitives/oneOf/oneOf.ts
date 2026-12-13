import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { Narrow, Primitive } from '../shared'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { requirePrimitive } from '../shared'

interface OneOfFailure<V, E> { notOneOf: { value: V, expectedValues: readonly E[] } }
interface FiniteMembers<A> { readonly kind: 'stepweave.validation/finite-members', readonly members: A }
interface OneOfContract extends ValidationContract, Dependent, ArgumentsDependent {
	params: [first: Primitive, ...rest: Primitive[]]
	readonly evidence: FiniteMembers<this['args']>
	input: unknown
	output: Narrow<this['currentInput'], this['args'][number]>
	failures: OneOfFailure<this['currentInput'], this['args'][number]>
}
const oneOfFactory = /* @__PURE__ */ defineValidationStepFactory('oneOf', { mode: 'sync' })
	.description('One of')
	.contract<OneOfContract>()
	.failureDocs({ notOneOf: { description: 'Expected one of' } })
	.dependent()
	.implement(({ step }) => <const A extends OneOfContract['params']>(...args: A) => {
		if (!args.length)
			throw new TypeError('At least one value required')
		for (const expected of args) requirePrimitive(expected)
		const expectedValues = Object.freeze(args)
		return step<A>({ evidence: Object.freeze({ kind: 'stepweave.validation/finite-members', members: expectedValues }), execute: ({ value, success, fail }) => expectedValues.some(expected => Object.is(value, expected)) ? success(value as Parameters<typeof success>[0]) : fail('notOneOf', { value, expectedValues }) })
	})
	.build()
export const oneOf = /* @__PURE__ */ bindInternalLeafHelpers(oneOfFactory)
