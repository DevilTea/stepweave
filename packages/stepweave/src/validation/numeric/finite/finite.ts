import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface FiniteFailure<V> { notFinite: { value: V } }
interface FiniteContract extends ValidationContract, Dependent {
	input: number
	output: this['currentInput']
	failures: FiniteFailure<this['currentInput']>
}
export const finite = /* @__PURE__ */ defineValidationStepFactory('finite', { mode: 'sync' })
	.description('Finite number')
	.contract<FiniteContract>()
	.failureDocs({ notFinite: { description: 'Expected finite number' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => Number.isFinite(value) ? success(value) : fail('notFinite', { value })))
	.build()
