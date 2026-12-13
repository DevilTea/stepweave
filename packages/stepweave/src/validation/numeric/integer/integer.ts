import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface IntegerFailure<V> { notInteger: { value: V } }
interface IntegerContract extends ValidationContract, Dependent {
	input: number
	output: this['currentInput']
	failures: IntegerFailure<this['currentInput']>
}
const integerFactory = /* @__PURE__ */ defineValidationStepFactory('integer', { mode: 'sync' })
	.description('Integer number')
	.contract<IntegerContract>()
	.failureDocs({ notInteger: { description: 'Expected integer number' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => Number.isInteger(value) ? success(value) : fail('notInteger', { value })))
	.build()
// A closed kernel that returns one fresh Result, so its helpers are bound
// once at setup like minLength.
export const integer = /* @__PURE__ */ bindInternalLeafHelpers(integerFactory)
