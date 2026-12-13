import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { canonicalBase64 } from '../base64-shared'

interface Base64Failure<V> { notBase64: { value: V } }
interface Base64Contract extends ValidationContract, Dependent {
	input: string
	output: this['currentInput']
	failures: Base64Failure<this['currentInput']>
}
const base64Factory = /* @__PURE__ */ defineValidationStepFactory('base64', { mode: 'sync' })
	.description('Canonical padded Base64 text')
	.contract<Base64Contract>()
	.failureDocs({ notBase64: { description: 'Expected canonical padded base64 text' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => canonicalBase64(value, false) ? success(value) : fail('notBase64', { value })))
	.build()
export const base64 = /* @__PURE__ */ bindInternalLeafHelpers(base64Factory)
