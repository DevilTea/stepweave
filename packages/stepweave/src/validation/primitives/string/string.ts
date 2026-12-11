import type { ValidationContract } from '../../../validation-authoring'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface NotText { notText: { value: unknown } }
interface Text extends ValidationContract { input: unknown, output: string, failures: NotText }
export const string = /* @__PURE__ */ defineValidationStepFactory('string', { mode: 'sync' })
	.description('String')
	.contract<Text>()
	.failureDocs({ notText: { description: 'Expected string' } })
	.implement(({ step }) => () => step(({ value, success, fail }) => typeof value === 'string' ? success(value) : fail('notText', { value })))
	.build()
