import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { createValidationStepFactory } from '../../../validation-authoring'

interface MinFailure<T> { tooShort: { value: T, minimum: number } }
interface Min extends ValidationContract, Dependent { params: [minimum: number], input: { length: number }, output: this['currentInput'], failures: MinFailure<this['currentInput']> }
export const minLength = /* @__PURE__ */ createValidationStepFactory('minLength', { mode: 'sync' })
	.description('Min')
	.interfaces<Min>()
	.failures({ tooShort: { description: 'Too short' } })
	.dependent()
	.implement(({ step }) => minimum => step(({ value, success, fail }) => value.length >= minimum ? success(value) : fail('tooShort', { value, minimum })))
	.done()
