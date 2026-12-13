import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { NumericArgsValid, NumericInput } from '../shared'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface AtLeastFailure<V, N> { notAtLeast: { value: V, minimum: N } }
interface AtLeastContract extends ValidationContract, ArgumentsDependent, Dependent {
	params: [minimum: number] | [minimum: bigint]
	readonly argsValid: NumericArgsValid<this['args']>
	input: NumericInput<this['args']>
	output: this['currentInput']
	failures: AtLeastFailure<this['currentInput'], this['args'][0]>
}
const atLeastFactory = /* @__PURE__ */ defineValidationStepFactory('atLeast', { mode: 'sync' })
	.description('Value at least the minimum')
	.contract<AtLeastContract>()
	.failureDocs({ notAtLeast: { description: 'Expected value at least the minimum' } })
	.dependent()
	.implement(({ step }) => <const A extends AtLeastContract['params']>(...args: A) => step<A>(({ value, success, fail }) => value >= args[0] ? success(value) : fail('notAtLeast', { value, minimum: args[0] })))
	.build()
// A closed kernel that returns one fresh Result, so its helpers are bound
// once at setup like minLength.
export const atLeast = /* @__PURE__ */ bindInternalLeafHelpers(atLeastFactory)
