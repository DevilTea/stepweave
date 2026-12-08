import type { ValidationContract } from '../../../validation-authoring'
import { createValidationStepFactory } from '../../../validation-authoring'

interface UnknownContract extends ValidationContract { input: unknown, output: unknown }
export const unknown = /* @__PURE__ */ createValidationStepFactory('unknown', { mode: 'sync' })
	.description('Accept any value')
	.interfaces<UnknownContract>()
	.implement(({ step }) => () => step(({ value, success }) => success(value)))
	.done()
