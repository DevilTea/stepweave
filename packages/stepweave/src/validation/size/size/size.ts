import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { SizeBearing } from '../../measurement/shared'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface SizeFailure<V, N> { notSize: { value: V, expected: N, size: number } }
interface SizeContract extends ValidationContract, Dependent, ArgumentsDependent {
	params: [expected: number]
	input: SizeBearing
	output: this['currentInput']
	failures: SizeFailure<this['currentInput'], this['args'][0]>
}
export const size = /* @__PURE__ */ defineValidationStepFactory('size', { mode: 'sync' })
	.description('Expected exact size')
	.contract<SizeContract>()
	.failureDocs({ notSize: { description: 'Expected exact size' } })
	.dependent()
	.implement(({ step }) => <const A extends SizeContract['params']>(...args: A) => step<A>(({ value, success, fail }) => {
		const size = value.size
		return size === args[0] ? success(value) : fail('notSize', { value, expected: args[0], size })
	}))
	.build()
