import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface ParseFailure<V> { invalidBooleanText: { value: V } }
interface Contract extends ValidationContract, Dependent {
	input: string
	output: boolean
	failures: ParseFailure<this['currentInput']>
}
export const parseBoolean = /* @__PURE__ */ defineValidationStepFactory('parseBoolean', { mode: 'sync' })
	.description('Parse exactly true or false text.')
	.contract<Contract>()
	.failureDocs({ invalidBooleanText: { description: 'Invalid boolean text' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => {
		return value === 'true' ? success(true) : value === 'false' ? success(false) : fail('invalidBooleanText', { value })
	}))
	.build()
