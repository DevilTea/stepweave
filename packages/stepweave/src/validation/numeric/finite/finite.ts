import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { createValidationStepFactory } from '../../../validation-authoring'

interface FiniteFailure<V> { notFinite: { value: V } }
interface FiniteContract extends ValidationContract, Dependent {
	input: number
	output: this['currentInput']
	failures: FiniteFailure<this['currentInput']>
}
export const finite = /* @__PURE__ */ createValidationStepFactory('finite', { mode: 'sync' })
	.description('Finite number')
	.interfaces<FiniteContract>()
	.failures({ notFinite: { description: 'Expected finite number' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => Number.isFinite(value) ? success(value) : fail('notFinite', { value })))
	.done()
