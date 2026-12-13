import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface ParseFailure<V> { invalidJSON: { value: V, error: unknown } }
interface JSONContract extends ValidationContract, Dependent {
	input: string
	output: this['currentInput']
	failures: ParseFailure<this['currentInput']>
}
const jsonFactory = /* @__PURE__ */ defineValidationStepFactory('json', { mode: 'sync' })
	.description('Validate native JSON text without changing it.')
	.contract<JSONContract>()
	.failureDocs({ invalidJSON: { description: 'JSON parsing failed' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => {
		try {
			JSON.parse(value)
		}
		catch (error) {
			return fail('invalidJSON', { value, error })
		}
		return success(value)
	}))
	.build()
export const json = /* @__PURE__ */ bindInternalLeafHelpers(jsonFactory)
