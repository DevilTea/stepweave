import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface FiniteFailure<V> { notFinite: { value: V } }
interface FiniteContract extends ValidationContract, Dependent {
	input: number
	output: this['currentInput']
	failures: FiniteFailure<this['currentInput']>
}
const finiteFactory = /* @__PURE__ */ defineValidationStepFactory('finite', { mode: 'sync' })
	.description('Finite number')
	.contract<FiniteContract>()
	.failureDocs({ notFinite: { description: 'Expected finite number' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => Number.isFinite(value) ? success(value) : fail('notFinite', { value })))
	.build()
export const finite = /* @__PURE__ */ bindInternalLeafHelpers(finiteFactory)
