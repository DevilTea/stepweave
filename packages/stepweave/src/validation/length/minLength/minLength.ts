import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { LengthBearing } from '../../measurement/shared'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface MinLengthFailure<V, N> { notMinLength: { value: V, minimum: N, length: number } }
interface MinLengthContract extends ValidationContract, Dependent, ArgumentsDependent {
	params: [minimum: number]
	input: LengthBearing
	output: this['currentInput']
	failures: MinLengthFailure<this['currentInput'], this['args'][0]>
}
export const minLength = /* @__PURE__ */ defineValidationStepFactory('minLength', { mode: 'sync' })
	.description('Expected length at least the minimum')
	.contract<MinLengthContract>()
	.failureDocs({ notMinLength: { description: 'Expected length at least the minimum' } })
	.dependent()
	.implement(({ step }) => <const A extends MinLengthContract['params']>(...args: A) => step<A>(({ value, success, fail }) => {
		const length = value.length
		return length >= args[0] ? success(value) : fail('notMinLength', { value, minimum: args[0], length })
	}))
	.build()
