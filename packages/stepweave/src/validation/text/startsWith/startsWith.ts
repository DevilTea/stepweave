import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { OptionalSecond } from '../../shared'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface PrefixFailure<V, S, P> { notStartsWith: { value: V, prefix: S, position: P } }
interface StartsWith extends ValidationContract, ArgumentsDependent, Dependent {
	params: [prefix: string, position?: number]
	input: string
	output: this['currentInput']
	failures: PrefixFailure<this['currentInput'], this['args'][0], OptionalSecond<this['args']>>
}
const startsWithFactory = /* @__PURE__ */ defineValidationStepFactory('startsWith', { mode: 'sync' })
	.description('Starts with')
	.contract<StartsWith>()
	.failureDocs({ notStartsWith: { description: 'Prefix mismatch' } })
	.dependent()
	.implement(({ step }) => <const A extends StartsWith['params']>(...args: A) => step<A>(({ value, success, fail }) => {
		const position = args[1] as OptionalSecond<A> & (number | undefined)
		return value.startsWith(args[0], position) ? success(value) : fail('notStartsWith', { value, prefix: args[0], position })
	}))
	.build()
export const startsWith = /* @__PURE__ */ bindInternalLeafHelpers(startsWithFactory)
