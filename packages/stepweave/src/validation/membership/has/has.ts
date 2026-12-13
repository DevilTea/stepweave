import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { SearchArgument } from '../../shared'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface HasCapability<E> { has: (expected: E) => boolean }
interface HasFailure<V, E> { notHas: { value: V, expected: E } }
interface Has extends ValidationContract, ArgumentsDependent, Dependent {
	params: [expected: unknown]
	input: HasCapability<SearchArgument<this['args']>>
	output: this['currentInput']
	failures: HasFailure<this['currentInput'], this['args'][0]>
}
const hasFactory = /* @__PURE__ */ defineValidationStepFactory('has', { mode: 'sync' })
	.description('Has')
	.contract<Has>()
	.failureDocs({ notHas: { description: 'Not present' } })
	.dependent()
	.implement(({ step }) => <const A extends Has['params']>(...args: A) => step<A>(({ value, success, fail }) => value.has(args[0] as SearchArgument<A>) ? success(value) : fail('notHas', { value, expected: args[0] })))
	.build()
export const has = /* @__PURE__ */ bindInternalLeafHelpers(hasFactory)
