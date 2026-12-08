import type { ValidationContract } from '../../../validation-authoring'
import { createValidationStepFactory } from '../../../validation-authoring'

interface BooleanFailure { notBoolean: { value: unknown } }
interface BooleanContract extends ValidationContract { input: unknown, output: boolean, failures: BooleanFailure }
export const boolean = /* @__PURE__ */ createValidationStepFactory('boolean', { mode: 'sync' })
	.description('Boolean')
	.interfaces<BooleanContract>()
	.failures({ notBoolean: { description: 'Expected boolean' } })
	.implement(({ step }) => () => step(({ value, success, fail }) => typeof value === 'boolean' ? success(value) : fail('notBoolean', { value })))
	.done()
