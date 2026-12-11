import type { ValidationContract } from '../../../validation-authoring'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface NumberFailure { notNumber: { value: unknown } }
interface NumberContract extends ValidationContract { input: unknown, output: number, failures: NumberFailure }
export const number = /* @__PURE__ */ defineValidationStepFactory('number', { mode: 'sync' })
	.description('Number')
	.contract<NumberContract>()
	.failureDocs({ notNumber: { description: 'Expected number' } })
	.implement(({ step }) => () => step(({ value, success, fail }) => typeof value === 'number' ? success(value) : fail('notNumber', { value })))
	.build()
