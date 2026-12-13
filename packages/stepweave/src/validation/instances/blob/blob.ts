import type { ValidationContract } from '../../../validation-authoring'
import type { PlatformInstance } from '../shared'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { hasPlatformBrand } from '../shared'

interface BlobContract extends ValidationContract {
	input: unknown
	output: PlatformInstance<'Blob'>
	failures: { notBlob: { value: unknown } }
}
const blobFactory = /* @__PURE__ */ defineValidationStepFactory('blob', { mode: 'sync' })
	.description('Validate a platform Blob.')
	.contract<BlobContract>()
	.failureDocs({ notBlob: { description: 'Expected Blob' } })
	.implement(({ step }) => () => step(({ value, success, fail }) => hasPlatformBrand(value, 'Blob', 'size') ? success(value as PlatformInstance<'Blob'>) : fail('notBlob', { value })))
	.build()
export const blob = /* @__PURE__ */ bindInternalLeafHelpers(blobFactory)
