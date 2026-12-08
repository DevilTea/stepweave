import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { SizeBearing } from '../../measurement/shared'
import { createValidationStepFactory } from '../../../validation-authoring'

interface MinSizeFailure<V, N> { notMinSize: { value: V, minimum: N, size: number } }
interface MinSizeContract extends ValidationContract, Dependent, ArgumentsDependent {
	params: [minimum: number]
	input: SizeBearing
	output: this['currentInput']
	failures: MinSizeFailure<this['currentInput'], this['args'][0]>
}
export const minSize = /* @__PURE__ */ createValidationStepFactory('minSize', { mode: 'sync' })
	.description('Expected size at least the minimum')
	.interfaces<MinSizeContract>()
	.failures({ notMinSize: { description: 'Expected size at least the minimum' } })
	.dependent()
	.implement(({ step }) => <const A extends MinSizeContract['params']>(...args: A) => step<A>(({ value, success, fail }) => {
		const size = value.size
		return size >= args[0] ? success(value) : fail('notMinSize', { value, minimum: args[0], size })
	}))
	.done()
