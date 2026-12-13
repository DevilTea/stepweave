import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface UnknownContract extends ValidationContract { input: unknown, output: unknown }
const unknownFactory = /* @__PURE__ */ defineValidationStepFactory('unknown', { mode: 'sync' })
	.description('Accept any value')
	.contract<UnknownContract>()
	.implement(({ step }) => () => step(({ value, success }) => success(value)))
	.build()
export const unknown = /* @__PURE__ */ bindInternalLeafHelpers(unknownFactory)
