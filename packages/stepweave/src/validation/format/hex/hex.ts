import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface HexFailure<V> { notHex: { value: V } }
interface HexContract extends ValidationContract, Dependent {
	input: string
	output: this['currentInput']
	failures: HexFailure<this['currentInput']>
}
const hexFactory = /* @__PURE__ */ defineValidationStepFactory('hex', { mode: 'sync' })
	.description('Hexadecimal digit text')
	.contract<HexContract>()
	.failureDocs({ notHex: { description: 'Expected hexadecimal digit text' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => /^[0-9a-f]+$/i.test(value) ? success(value) : fail('notHex', { value })))
	.build()
export const hex = /* @__PURE__ */ bindInternalLeafHelpers(hexFactory)
