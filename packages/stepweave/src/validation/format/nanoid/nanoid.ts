import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface NanoidFailure<V> { notNanoid: { value: V } }
interface NanoidContract extends ValidationContract, Dependent {
	input: string
	output: this['currentInput']
	failures: NanoidFailure<this['currentInput']>
}
const nanoidFactory = /* @__PURE__ */ defineValidationStepFactory('nanoid', { mode: 'sync' })
	.description('Nano ID default alphabet text')
	.contract<NanoidContract>()
	.failureDocs({ notNanoid: { description: 'Expected nano id default alphabet text' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => /^[\w-]+$/.test(value) ? success(value) : fail('notNanoid', { value })))
	.build()
export const nanoid = /* @__PURE__ */ bindInternalLeafHelpers(nanoidFactory)
