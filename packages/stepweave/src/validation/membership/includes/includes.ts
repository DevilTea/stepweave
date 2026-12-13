import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { OptionalSecond, SearchArgument } from '../../shared'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface IncludesCapability<E> { includes: (expected: E, position?: number) => boolean }
interface IncludesFailure<V, E, P> { notIncludes: { value: V, expected: E, position: P } }
interface Includes extends ValidationContract, ArgumentsDependent, Dependent {
	params: [expected: unknown, position?: number]
	input: IncludesCapability<SearchArgument<this['args']>>
	output: this['currentInput']
	failures: IncludesFailure<this['currentInput'], this['args'][0], OptionalSecond<this['args']>>
}
const includesFactory = /* @__PURE__ */ defineValidationStepFactory('includes', { mode: 'sync' })
	.description('Includes')
	.contract<Includes>()
	.failureDocs({ notIncludes: { description: 'Not included' } })
	.dependent()
	.implement(({ step }) => <const A extends Includes['params']>(...args: A) => step<A>(({ value, success, fail }) => {
		const expected = args[0] as SearchArgument<A>
		const position = args[1] as OptionalSecond<A> & (number | undefined)
		const found = args.length === 1 ? value.includes(expected) : value.includes(expected, position)
		return found ? success(value) : fail('notIncludes', { value, expected: args[0], position })
	}))
	.build()
export const includes = /* @__PURE__ */ bindInternalLeafHelpers(includesFactory)
