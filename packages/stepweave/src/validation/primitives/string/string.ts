import type { ValidationContract } from '../../../validation-authoring'
import { createValidationStepFactory } from '../../../validation-authoring'

interface NotText { notText: { value: unknown } }
interface Text extends ValidationContract { input: unknown, output: string, failures: NotText }
export const string = /* @__PURE__ */ createValidationStepFactory('string', { mode: 'sync' })
	.description('String')
	.interfaces<Text>()
	.failures({ notText: { description: 'Expected string' } })
	.implement(({ step }) => () => step(({ value, success, fail }) => typeof value === 'string' ? success(value) : fail('notText', { value })))
	.done()
