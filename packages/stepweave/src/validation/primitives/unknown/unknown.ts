import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface UnknownContract extends ValidationContract { input: unknown, output: unknown }
const unknownFactory = /* @__PURE__ */ defineValidationStepFactory('unknown', { mode: 'sync' })
	.description('Accept any value')
	.contract<UnknownContract>()
	.implement(({ step }) => () => step(({ value, success }) => success(value)))
	.build()
// A closed kernel that returns one fresh Result, so its helpers are bound
// once at setup like number and string.
export const unknown = /* @__PURE__ */ bindInternalLeafHelpers(unknownFactory)
