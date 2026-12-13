import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { SizeBearing } from '../../measurement/shared'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface MinSizeFailure<V, N> { notMinSize: { value: V, minimum: N, size: number } }
interface MinSizeContract extends ValidationContract, Dependent, ArgumentsDependent {
	params: [minimum: number]
	input: SizeBearing
	output: this['currentInput']
	failures: MinSizeFailure<this['currentInput'], this['args'][0]>
}
const minSizeFactory = /* @__PURE__ */ defineValidationStepFactory('minSize', { mode: 'sync' })
	.description('Expected size at least the minimum')
	.contract<MinSizeContract>()
	.failureDocs({ notMinSize: { description: 'Expected size at least the minimum' } })
	.dependent()
	.implement(({ step }) => <const A extends MinSizeContract['params']>(...args: A) => step<A>(({ value, success, fail }) => {
		const size = value.size
		return size >= args[0] ? success(value) : fail('notMinSize', { value, minimum: args[0], size })
	}))
	.build()
export const minSize = /* @__PURE__ */ bindInternalLeafHelpers(minSizeFactory)
