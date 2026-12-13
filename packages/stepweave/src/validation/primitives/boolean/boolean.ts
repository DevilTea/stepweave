import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface BooleanFailure { notBoolean: { value: unknown } }
interface BooleanContract extends ValidationContract { input: unknown, output: boolean, failures: BooleanFailure }
const booleanFactory = /* @__PURE__ */ defineValidationStepFactory('boolean', { mode: 'sync' })
	.description('Boolean')
	.contract<BooleanContract>()
	.failureDocs({ notBoolean: { description: 'Expected boolean' } })
	.implement(({ step }) => () => step(({ value, success, fail }) => typeof value === 'boolean' ? success(value) : fail('notBoolean', { value })))
	.build()
export const boolean = /* @__PURE__ */ bindInternalLeafHelpers(booleanFactory)
