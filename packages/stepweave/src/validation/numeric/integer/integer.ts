import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { createValidationStepFactory } from '../../../validation-authoring'

interface IntegerFailure<V> { notInteger: { value: V } }
interface IntegerContract extends ValidationContract, Dependent {
	input: number
	output: this['currentInput']
	failures: IntegerFailure<this['currentInput']>
}
export const integer = /* @__PURE__ */ createValidationStepFactory('integer', { mode: 'sync' })
	.description('Integer number')
	.interfaces<IntegerContract>()
	.failures({ notInteger: { description: 'Expected integer number' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => Number.isInteger(value) ? success(value) : fail('notInteger', { value })))
	.done()
