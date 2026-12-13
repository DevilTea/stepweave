import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface IsNaNFailure<V> { notNaN: { value: V } }
interface IsNaNContract extends ValidationContract, Dependent {
	input: number
	output: this['currentInput']
	failures: IsNaNFailure<this['currentInput']>
}
const isNaNFactory = /* @__PURE__ */ defineValidationStepFactory('isNaN', { mode: 'sync' })
	.description('NaN')
	.contract<IsNaNContract>()
	.failureDocs({ notNaN: { description: 'Expected nan' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => Number.isNaN(value) ? success(value) : fail('notNaN', { value })))
	.build()
// A closed kernel that returns one fresh Result, so its helpers are bound
// once at setup like minLength.
export const isNaN = /* @__PURE__ */ bindInternalLeafHelpers(isNaNFactory)
