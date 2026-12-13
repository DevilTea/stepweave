import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface MacFailure<V> { notMac: { value: V } }
interface MacContract extends ValidationContract, Dependent {
	input: string
	output: this['currentInput']
	failures: MacFailure<this['currentInput']>
}
const macFactory = /* @__PURE__ */ defineValidationStepFactory('mac', { mode: 'sync' })
	.description('48-bit MAC address text')
	.contract<MacContract>()
	.failureDocs({ notMac: { description: 'Expected 48-bit mac address text' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => /^[0-9a-f]{2}([:-])(?:[0-9a-f]{2}\1){4}[0-9a-f]{2}$/i.test(value) ? success(value) : fail('notMac', { value })))
	.build()
export const mac = /* @__PURE__ */ bindInternalLeafHelpers(macFactory)
