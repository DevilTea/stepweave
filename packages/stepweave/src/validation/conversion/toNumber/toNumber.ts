import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface ConversionFailure<V> { conversionFailed: { value: V, error: unknown } }
interface Contract extends ValidationContract, Dependent {
	input: unknown
	output: number
	failures: ConversionFailure<this['currentInput']>
}
const toNumberFactory = /* @__PURE__ */ defineValidationStepFactory('toNumber', { mode: 'sync' })
	.description('Convert with native Number semantics.')
	.contract<Contract>()
	.failureDocs({ conversionFailed: { description: 'Native conversion threw' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => {
		let converted: number
		try {
			converted = Number(value)
		}
		catch (error) {
			return fail('conversionFailed', { value, error })
		}
		return success(converted)
	}))
	.build()
export const toNumber = /* @__PURE__ */ bindInternalLeafHelpers(toNumberFactory)
