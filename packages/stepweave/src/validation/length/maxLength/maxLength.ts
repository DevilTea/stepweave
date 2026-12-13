import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { LengthBearing } from '../../measurement/shared'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface MaxLengthFailure<V, N> { notMaxLength: { value: V, maximum: N, length: number } }
interface MaxLengthContract extends ValidationContract, Dependent, ArgumentsDependent {
	params: [maximum: number]
	input: LengthBearing
	output: this['currentInput']
	failures: MaxLengthFailure<this['currentInput'], this['args'][0]>
}
const maxLengthFactory = /* @__PURE__ */ defineValidationStepFactory('maxLength', { mode: 'sync' })
	.description('Expected length at most the maximum')
	.contract<MaxLengthContract>()
	.failureDocs({ notMaxLength: { description: 'Expected length at most the maximum' } })
	.dependent()
	.implement(({ step }) => <const A extends MaxLengthContract['params']>(...args: A) => step<A>(({ value, success, fail }) => {
		const length = value.length
		return length <= args[0] ? success(value) : fail('notMaxLength', { value, maximum: args[0], length })
	}))
	.build()
// A closed kernel that returns one fresh Result, so its helpers are bound
// once at setup like minLength.
export const maxLength = /* @__PURE__ */ bindInternalLeafHelpers(maxLengthFactory)
