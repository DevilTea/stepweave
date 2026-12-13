import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { MeasurementInput, MeasurementKey } from '../shared'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface NotEmptyFailure<V, K> { notNonEmpty: { value: V, property: K, observed: number } }
interface NotEmptyContract extends ValidationContract, Dependent, ArgumentsDependent {
	params: [property: MeasurementKey]
	input: MeasurementInput<this['args'][0]>
	output: this['currentInput']
	failures: NotEmptyFailure<this['currentInput'], this['args'][0]>
}
const notEmptyFactory = /* @__PURE__ */ defineValidationStepFactory('notEmpty', { mode: 'sync' })
	.description('Expected positive measurement')
	.contract<NotEmptyContract>()
	.failureDocs({ notNonEmpty: { description: 'Expected positive measurement' } })
	.dependent()
	.implement(({ step }) => <const A extends NotEmptyContract['params']>(...args: A) => step<A>(({ value, success, fail }) => {
		// A[0] is constrained to MeasurementKey; TS cannot simplify its generic Extract.
		const property = args[0] as Extract<A[0], MeasurementKey>
		const observed = value[property]
		return observed > 0 ? success(value) : fail('notNonEmpty', { value, property: args[0], observed })
	}))
	.build()
export const notEmpty = /* @__PURE__ */ bindInternalLeafHelpers(notEmptyFactory)
