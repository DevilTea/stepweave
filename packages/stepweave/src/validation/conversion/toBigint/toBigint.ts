import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface ConversionFailure<V> { conversionFailed: { value: V, error: unknown } }
interface Contract extends ValidationContract, Dependent {
	input: unknown
	output: bigint
	failures: ConversionFailure<this['currentInput']>
}
const toBigintFactory = /* @__PURE__ */ defineValidationStepFactory('toBigint', { mode: 'sync' })
	.description('Convert with native BigInt semantics.')
	.contract<Contract>()
	.failureDocs({ conversionFailed: { description: 'Native conversion threw' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => {
		let converted: bigint
		try {
			converted = BigInt(value as string | number | bigint | boolean)
		}
		catch (error) {
			return fail('conversionFailed', { value, error })
		}
		return success(converted)
	}))
	.build()
export const toBigint = /* @__PURE__ */ bindInternalLeafHelpers(toBigintFactory)
