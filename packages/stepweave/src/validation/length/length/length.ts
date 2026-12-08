import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { LengthBearing } from '../../measurement/shared'
import { createValidationStepFactory } from '../../../validation-authoring'

interface LengthFailure<V, N> { notLength: { value: V, expected: N, length: number } }
interface LengthContract extends ValidationContract, Dependent, ArgumentsDependent {
	params: [expected: number]
	input: LengthBearing
	output: this['currentInput']
	failures: LengthFailure<this['currentInput'], this['args'][0]>
}
export const length = /* @__PURE__ */ createValidationStepFactory('length', { mode: 'sync' })
	.description('Expected exact length')
	.interfaces<LengthContract>()
	.failures({ notLength: { description: 'Expected exact length' } })
	.dependent()
	.implement(({ step }) => <const A extends LengthContract['params']>(...args: A) => step<A>(({ value, success, fail }) => {
		const length = value.length
		return length === args[0] ? success(value) : fail('notLength', { value, expected: args[0], length })
	}))
	.done()
