import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface HasValueFailure<V, E> { notHasValue: { value: V, expected: E } }
interface HasValue extends ValidationContract, ArgumentsDependent, Dependent {
	params: [expected: unknown]
	input: { values: () => Iterable<unknown> }
	output: this['currentInput']
	failures: HasValueFailure<this['currentInput'], this['args'][0]>
}
const hasValueFactory = /* @__PURE__ */ defineValidationStepFactory('hasValue', { mode: 'sync' })
	.description('Has value')
	.contract<HasValue>()
	.failureDocs({ notHasValue: { description: 'Value not present' } })
	.dependent()
	.implement(({ step }) => <const A extends HasValue['params']>(...args: A) => step<A>(({ value, success, fail }) => {
		for (const entry of value.values()) {
			if (entry === args[0] || (Number.isNaN(entry) && Number.isNaN(args[0])))
				return success(value)
		}
		return fail('notHasValue', { value, expected: args[0] })
	}))
	.build()
export const hasValue = /* @__PURE__ */ bindInternalLeafHelpers(hasValueFactory)
