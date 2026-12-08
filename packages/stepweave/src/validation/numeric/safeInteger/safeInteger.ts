import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { createValidationStepFactory } from '../../../validation-authoring'

interface SafeIntegerFailure<V> { notSafeInteger: { value: V } }
interface SafeIntegerContract extends ValidationContract, Dependent {
	input: number
	output: this['currentInput']
	failures: SafeIntegerFailure<this['currentInput']>
}
export const safeInteger = /* @__PURE__ */ createValidationStepFactory('safeInteger', { mode: 'sync' })
	.description('Safe integer')
	.interfaces<SafeIntegerContract>()
	.failures({ notSafeInteger: { description: 'Expected safe integer' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => Number.isSafeInteger(value) ? success(value) : fail('notSafeInteger', { value })))
	.done()
