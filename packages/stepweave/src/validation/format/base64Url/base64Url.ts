import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { canonicalBase64 } from '../base64-shared'

interface Base64UrlFailure<V> { notBase64Url: { value: V } }
interface Base64UrlContract extends ValidationContract, Dependent {
	input: string
	output: this['currentInput']
	failures: Base64UrlFailure<this['currentInput']>
}
const base64UrlFactory = /* @__PURE__ */ defineValidationStepFactory('base64Url', { mode: 'sync' })
	.description('Canonical unpadded Base64url text')
	.contract<Base64UrlContract>()
	.failureDocs({ notBase64Url: { description: 'Expected canonical unpadded base64url text' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => canonicalBase64(value, true) ? success(value) : fail('notBase64Url', { value })))
	.build()
export const base64Url = /* @__PURE__ */ bindInternalLeafHelpers(base64UrlFactory)
