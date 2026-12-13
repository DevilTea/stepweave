import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

import { isHostname } from '../hostname-shared'

interface HostnameFailure<V> { notHostname: { value: V } }
interface HostnameContract extends ValidationContract, Dependent {
	input: string
	output: this['currentInput']
	failures: HostnameFailure<this['currentInput']>
}
const hostnameFactory = /* @__PURE__ */ defineValidationStepFactory('hostname', { mode: 'sync' })
	.description('ASCII hostname text')
	.contract<HostnameContract>()
	.failureDocs({ notHostname: { description: 'Expected ascii hostname text' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => isHostname(value, true) ? success(value) : fail('notHostname', { value })))
	.build()
export const hostname = /* @__PURE__ */ bindInternalLeafHelpers(hostnameFactory)
