import type { ValidationContract } from '../../../validation-authoring'
import type { PlatformInstance } from '../shared'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { hasPlatformBrand } from '../shared'

interface FileContract extends ValidationContract {
	input: unknown
	output: PlatformInstance<'File'>
	failures: { notFile: { value: unknown } }
}
export const file = /* @__PURE__ */ defineValidationStepFactory('file', { mode: 'sync' })
	.description('Validate a platform File.')
	.contract<FileContract>()
	.failureDocs({ notFile: { description: 'Expected File' } })
	.implement(({ step }) => () => step(({ value, success, fail }) => hasPlatformBrand(value, 'File', 'name') ? success(value as PlatformInstance<'File'>) : fail('notFile', { value })))
	.build()
