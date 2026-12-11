import type { Bound, Configured, ErrorOf, Generic } from '../../../index'
import type { FluentOverride, Next } from '../../../internal/pipeline'
import type { ValidationContract } from '../../../validation-authoring'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface RefineFailure<I> { predicateFailed: { value: I } }
interface RefineContract extends ValidationContract, Generic<{ I: unknown, O: unknown }> {
	input: this['generics']['I']
	output: this['generics']['O']
	failures: RefineFailure<this['generics']['I']>
	factory: {
		<I, O extends I>(predicate: (value: I) => value is O): RefineStep<I, O>
		<I>(predicate: (value: I) => boolean): RefineStep<I, I>
	}
}
type RefineStep<I, O> = Configured<Bound<RefineContract, { I: I, O: O }>, 'sync'>
type RefineIssues<I> = ErrorOf<RefineStep<I, I>>
interface RefineMethod<S extends FluentOverride> {
	<O extends S['value']>(predicate: (value: S['value']) => value is O): Next<S, O, RefineIssues<S['value']>>
	(predicate: (value: S['value']) => boolean): Next<S, S['value'], RefineIssues<S['value']>>
}
interface RefineFluent extends FluentOverride { method: RefineMethod<this> }
export const refine = /* @__PURE__ */ defineValidationStepFactory('refine', { mode: 'sync' })
	.description('Predicate refinement')
	.contract<RefineContract>()
	.failureDocs({ predicateFailed: { description: 'Predicate returned false' } })
	.implement(({ step }) => <I>(predicate: (value: I) => boolean) => {
		if (typeof predicate !== 'function')
			throw new TypeError('Expected callable predicate')
		return step<{ I: I, O: I }>(({ value, success, fail }) => {
			const result = predicate(value)
			if (typeof result !== 'boolean')
				throw new TypeError('Expected boolean predicate result')
			return result ? success(value) : fail('predicateFailed', { value })
		})
	})
	.fluentOverride<RefineFluent>()
	.build()
