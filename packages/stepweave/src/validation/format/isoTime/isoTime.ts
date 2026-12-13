import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { isIsoTime } from '../calendar-shared'

interface IsoTimeFailure<V> { notIsoTime: { value: V } }
interface IsoTimeContract extends ValidationContract, Dependent {
	input: string
	output: this['currentInput']
	failures: IsoTimeFailure<this['currentInput']>
}
const isoTimeFactory = /* @__PURE__ */ defineValidationStepFactory('isoTime', { mode: 'sync' })
	.description('Clock time text')
	.contract<IsoTimeContract>()
	.failureDocs({ notIsoTime: { description: 'Expected clock time text' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => isIsoTime(value) ? success(value) : fail('notIsoTime', { value })))
	.build()
export const isoTime = /* @__PURE__ */ bindInternalLeafHelpers(isoTimeFactory)
