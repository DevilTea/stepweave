import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface IntegerFailure<V> { notInteger: { value: V } }
interface IntegerContract extends ValidationContract, Dependent {
	input: number
	output: this['currentInput']
	failures: IntegerFailure<this['currentInput']>
}
export const integer = /* @__PURE__ */ defineValidationStepFactory('integer', { mode: 'sync' })
	.description('Integer number')
	.contract<IntegerContract>()
	.failureDocs({ notInteger: { description: 'Expected integer number' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => Number.isInteger(value) ? success(value) : fail('notInteger', { value })))
	.build()
