import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { createValidationStepFactory } from '../../../validation-authoring'

interface IsNaNFailure<V> { notNaN: { value: V } }
interface IsNaNContract extends ValidationContract, Dependent {
	input: number
	output: this['currentInput']
	failures: IsNaNFailure<this['currentInput']>
}
export const isNaN = /* @__PURE__ */ createValidationStepFactory('isNaN', { mode: 'sync' })
	.description('NaN')
	.interfaces<IsNaNContract>()
	.failures({ notNaN: { description: 'Expected nan' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => Number.isNaN(value) ? success(value) : fail('notNaN', { value })))
	.done()
