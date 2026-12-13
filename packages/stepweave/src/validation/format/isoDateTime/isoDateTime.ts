import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { isIsoDateTime } from '../calendar-shared'

interface IsoDateTimeFailure<V> { notIsoDateTime: { value: V } }
interface IsoDateTimeContract extends ValidationContract, Dependent {
	input: string
	output: this['currentInput']
	failures: IsoDateTimeFailure<this['currentInput']>
}
const isoDateTimeFactory = /* @__PURE__ */ defineValidationStepFactory('isoDateTime', { mode: 'sync' })
	.description('Calendar date-time text')
	.contract<IsoDateTimeContract>()
	.failureDocs({ notIsoDateTime: { description: 'Expected calendar date-time text' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => isIsoDateTime(value) ? success(value) : fail('notIsoDateTime', { value })))
	.build()
export const isoDateTime = /* @__PURE__ */ bindInternalLeafHelpers(isoDateTimeFactory)
