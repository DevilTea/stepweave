import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface ParseFailure<V> { invalidBigintText: { value: V } }
interface Contract extends ValidationContract, Dependent {
	input: string
	output: bigint
	failures: ParseFailure<this['currentInput']>
}
const parseBigintFactory = /* @__PURE__ */ defineValidationStepFactory('parseBigint', { mode: 'sync' })
	.description('Parse nonblank text with native BigInt grammar.')
	.contract<Contract>()
	.failureDocs({ invalidBigintText: { description: 'Invalid bigint text' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => {
		if (value.trim() === '')
			return fail('invalidBigintText', { value })
		let parsed: bigint
		try {
			parsed = BigInt(value)
		}
		catch {
			return fail('invalidBigintText', { value })
		}
		return success(parsed)
	}))
	.build()
export const parseBigint = /* @__PURE__ */ bindInternalLeafHelpers(parseBigintFactory)
