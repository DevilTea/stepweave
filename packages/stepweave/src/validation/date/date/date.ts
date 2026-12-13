import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { readDateTime } from '../shared'

interface DateContract extends ValidationContract {
	input: unknown
	output: Date
	failures: { notDate: { value: unknown }, invalidDate: { value: Date } }
}
const dateFactory = /* @__PURE__ */ defineValidationStepFactory('date', { mode: 'sync' })
	.description('Validate a genuine and valid Date.')
	.contract<DateContract>()
	.failureDocs({ notDate: { description: 'Expected Date' }, invalidDate: { description: 'Expected valid Date' } })
	.implement(({ step }) => () => step(({ value, success, fail }) => {
		const time = readDateTime(value)
		if (time === undefined)
			return fail('notDate', { value })
		if (Number.isNaN(time))
			return fail('invalidDate', { value: value as Date })
		return success(value as Date)
	}))
	.build()
export const date = /* @__PURE__ */ bindInternalLeafHelpers(dateFactory)
