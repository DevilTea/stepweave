import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { NumericArgsValid, NumericInput } from '../shared'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface GreaterThanFailure<V, N> { notGreaterThan: { value: V, minimum: N } }
interface GreaterThanContract extends ValidationContract, ArgumentsDependent, Dependent {
	params: [minimum: number] | [minimum: bigint]
	readonly argsValid: NumericArgsValid<this['args']>
	input: NumericInput<this['args']>
	output: this['currentInput']
	failures: GreaterThanFailure<this['currentInput'], this['args'][0]>
}
const greaterThanFactory = /* @__PURE__ */ defineValidationStepFactory('greaterThan', { mode: 'sync' })
	.description('Value greater than the minimum')
	.contract<GreaterThanContract>()
	.failureDocs({ notGreaterThan: { description: 'Expected value greater than the minimum' } })
	.dependent()
	.implement(({ step }) => <const A extends GreaterThanContract['params']>(...args: A) => step<A>(({ value, success, fail }) => value > args[0] ? success(value) : fail('notGreaterThan', { value, minimum: args[0] })))
	.build()
// A closed kernel that returns one fresh Result, so its helpers are bound
// once at setup like minLength.
export const greaterThan = /* @__PURE__ */ bindInternalLeafHelpers(greaterThanFactory)
