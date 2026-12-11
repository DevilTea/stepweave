import type { ValidationContract } from '../../../validation-authoring'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface UnknownContract extends ValidationContract { input: unknown, output: unknown }
export const unknown = /* @__PURE__ */ defineValidationStepFactory('unknown', { mode: 'sync' })
	.description('Accept any value')
	.contract<UnknownContract>()
	.implement(({ step }) => () => step(({ value, success }) => success(value)))
	.build()
