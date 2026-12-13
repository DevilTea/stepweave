import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { isIsoDate } from '../calendar-shared'

interface IsoDateFailure<V> { notIsoDate: { value: V } }
interface IsoDateContract extends ValidationContract, Dependent {
	input: string
	output: this['currentInput']
	failures: IsoDateFailure<this['currentInput']>
}
const isoDateFactory = /* @__PURE__ */ defineValidationStepFactory('isoDate', { mode: 'sync' })
	.description('Calendar date text')
	.contract<IsoDateContract>()
	.failureDocs({ notIsoDate: { description: 'Expected calendar date text' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => isIsoDate(value) ? success(value) : fail('notIsoDate', { value })))
	.build()
export const isoDate = /* @__PURE__ */ bindInternalLeafHelpers(isoDateFactory)
