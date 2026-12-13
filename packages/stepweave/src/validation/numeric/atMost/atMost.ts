import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { NumericArgsValid, NumericInput } from '../shared'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface AtMostFailure<V, N> { notAtMost: { value: V, maximum: N } }
interface AtMostContract extends ValidationContract, ArgumentsDependent, Dependent {
	params: [maximum: number] | [maximum: bigint]
	readonly argsValid: NumericArgsValid<this['args']>
	input: NumericInput<this['args']>
	output: this['currentInput']
	failures: AtMostFailure<this['currentInput'], this['args'][0]>
}
const atMostFactory = /* @__PURE__ */ defineValidationStepFactory('atMost', { mode: 'sync' })
	.description('Value at most the maximum')
	.contract<AtMostContract>()
	.failureDocs({ notAtMost: { description: 'Expected value at most the maximum' } })
	.dependent()
	.implement(({ step }) => <const A extends AtMostContract['params']>(...args: A) => step<A>(({ value, success, fail }) => value <= args[0] ? success(value) : fail('notAtMost', { value, maximum: args[0] })))
	.build()
export const atMost = /* @__PURE__ */ bindInternalLeafHelpers(atMostFactory)
