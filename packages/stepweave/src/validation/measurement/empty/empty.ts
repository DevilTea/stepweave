import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { MeasurementInput, MeasurementKey } from '../shared'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface EmptyFailure<V, K> { notEmpty: { value: V, property: K, observed: number } }
interface EmptyContract extends ValidationContract, Dependent, ArgumentsDependent {
	params: [property: MeasurementKey]
	input: MeasurementInput<this['args'][0]>
	output: this['currentInput']
	failures: EmptyFailure<this['currentInput'], this['args'][0]>
}
const emptyFactory = /* @__PURE__ */ defineValidationStepFactory('empty', { mode: 'sync' })
	.description('Expected zero measurement')
	.contract<EmptyContract>()
	.failureDocs({ notEmpty: { description: 'Expected zero measurement' } })
	.dependent()
	.implement(({ step }) => <const A extends EmptyContract['params']>(...args: A) => step<A>(({ value, success, fail }) => {
		// A[0] is constrained to MeasurementKey; TS cannot simplify its generic Extract.
		const property = args[0] as Extract<A[0], MeasurementKey>
		const observed = value[property]
		return observed === 0 ? success(value) : fail('notEmpty', { value, property: args[0], observed })
	}))
	.build()
export const empty = /* @__PURE__ */ bindInternalLeafHelpers(emptyFactory)
