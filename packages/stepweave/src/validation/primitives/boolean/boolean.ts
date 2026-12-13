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
// A closed kernel that returns one fresh Result from success or fail, so its
// helpers can be bound once at setup like number and string.
export const boolean = /* @__PURE__ */ bindInternalLeafHelpers(booleanFactory)
