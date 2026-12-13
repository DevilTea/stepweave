import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { NumericArgsValid, NumericInput } from '../shared'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface LessThanFailure<V, N> { notLessThan: { value: V, maximum: N } }
interface LessThanContract extends ValidationContract, ArgumentsDependent, Dependent {
	params: [maximum: number] | [maximum: bigint]
	readonly argsValid: NumericArgsValid<this['args']>
	input: NumericInput<this['args']>
	output: this['currentInput']
	failures: LessThanFailure<this['currentInput'], this['args'][0]>
}
const lessThanFactory = /* @__PURE__ */ defineValidationStepFactory('lessThan', { mode: 'sync' })
	.description('Value less than the maximum')
	.contract<LessThanContract>()
	.failureDocs({ notLessThan: { description: 'Expected value less than the maximum' } })
	.dependent()
	.implement(({ step }) => <const A extends LessThanContract['params']>(...args: A) => step<A>(({ value, success, fail }) => value < args[0] ? success(value) : fail('notLessThan', { value, maximum: args[0] })))
	.build()
// A closed kernel that returns one fresh Result, so its helpers are bound
// once at setup like minLength.
export const lessThan = /* @__PURE__ */ bindInternalLeafHelpers(lessThanFactory)
