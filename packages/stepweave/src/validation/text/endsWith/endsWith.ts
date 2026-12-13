import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { OptionalSecond } from '../../shared'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface SuffixFailure<V, S, P> { notEndsWith: { value: V, suffix: S, endPosition: P } }
interface EndsWith extends ValidationContract, ArgumentsDependent, Dependent {
	params: [suffix: string, endPosition?: number]
	input: string
	output: this['currentInput']
	failures: SuffixFailure<this['currentInput'], this['args'][0], OptionalSecond<this['args']>>
}
const endsWithFactory = /* @__PURE__ */ defineValidationStepFactory('endsWith', { mode: 'sync' })
	.description('Ends with')
	.contract<EndsWith>()
	.failureDocs({ notEndsWith: { description: 'Suffix mismatch' } })
	.dependent()
	.implement(({ step }) => <const A extends EndsWith['params']>(...args: A) => step<A>(({ value, success, fail }) => {
		const endPosition = args[1] as OptionalSecond<A> & (number | undefined)
		return value.endsWith(args[0], endPosition) ? success(value) : fail('notEndsWith', { value, suffix: args[0], endPosition })
	}))
	.build()
export const endsWith = /* @__PURE__ */ bindInternalLeafHelpers(endsWithFactory)
