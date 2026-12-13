import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface SafeIntegerFailure<V> { notSafeInteger: { value: V } }
interface SafeIntegerContract extends ValidationContract, Dependent {
	input: number
	output: this['currentInput']
	failures: SafeIntegerFailure<this['currentInput']>
}
const safeIntegerFactory = /* @__PURE__ */ defineValidationStepFactory('safeInteger', { mode: 'sync' })
	.description('Safe integer')
	.contract<SafeIntegerContract>()
	.failureDocs({ notSafeInteger: { description: 'Expected safe integer' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => Number.isSafeInteger(value) ? success(value) : fail('notSafeInteger', { value })))
	.build()
// A closed kernel that returns one fresh Result, so its helpers are bound
// once at setup like minLength.
export const safeInteger = /* @__PURE__ */ bindInternalLeafHelpers(safeIntegerFactory)
