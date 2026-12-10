import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface IsNaNFailure<V> { notNaN: { value: V } }
interface IsNaNContract extends ValidationContract, Dependent {
	input: number
	output: this['currentInput']
	failures: IsNaNFailure<this['currentInput']>
}
export const isNaN = /* @__PURE__ */ defineValidationStepFactory('isNaN', { mode: 'sync' })
	.description('NaN')
	.contract<IsNaNContract>()
	.failureDocs({ notNaN: { description: 'Expected nan' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => Number.isNaN(value) ? success(value) : fail('notNaN', { value })))
	.build()
