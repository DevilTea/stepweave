import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { isEmail } from '../email-shared'

interface EmailFailure<V> { notEmail: { value: V } }
interface EmailContract extends ValidationContract, Dependent {
	input: string
	output: this['currentInput']
	failures: EmailFailure<this['currentInput']>
}
const emailFactory = /* @__PURE__ */ defineValidationStepFactory('email', { mode: 'sync' })
	.description('ASCII mailbox text')
	.contract<EmailContract>()
	.failureDocs({ notEmail: { description: 'Expected ascii mailbox text' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => isEmail(value) ? success(value) : fail('notEmail', { value })))
	.build()
export const email = /* @__PURE__ */ bindInternalLeafHelpers(emailFactory)
