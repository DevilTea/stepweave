import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { SizeBearing } from '../../measurement/shared'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface MaxSizeFailure<V, N> { notMaxSize: { value: V, maximum: N, size: number } }
interface MaxSizeContract extends ValidationContract, Dependent, ArgumentsDependent {
	params: [maximum: number]
	input: SizeBearing
	output: this['currentInput']
	failures: MaxSizeFailure<this['currentInput'], this['args'][0]>
}
const maxSizeFactory = /* @__PURE__ */ defineValidationStepFactory('maxSize', { mode: 'sync' })
	.description('Expected size at most the maximum')
	.contract<MaxSizeContract>()
	.failureDocs({ notMaxSize: { description: 'Expected size at most the maximum' } })
	.dependent()
	.implement(({ step }) => <const A extends MaxSizeContract['params']>(...args: A) => step<A>(({ value, success, fail }) => {
		const size = value.size
		return size <= args[0] ? success(value) : fail('notMaxSize', { value, maximum: args[0], size })
	}))
	.build()
export const maxSize = /* @__PURE__ */ bindInternalLeafHelpers(maxSizeFactory)
