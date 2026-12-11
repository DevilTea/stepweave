import type { Bound, Configured, ErrorOf, Generic } from '../../../index'
import type { FluentOverride, Next } from '../../../internal/pipeline'
import type { ValidationContract } from '../../../validation-authoring'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface RefineFailure<I> { predicateFailed: { value: I } }
interface AsyncRefineContract extends ValidationContract, Generic<{ I: unknown }> {
	input: this['generics']['I']
	output: this['generics']['I']
	failures: RefineFailure<this['generics']['I']>
	factory: <I>(predicate: (value: I) => boolean | PromiseLike<boolean>) => AsyncRefineStep<I>
}
type AsyncRefineStep<I> = Configured<Bound<AsyncRefineContract, { I: I }>, 'async'>
interface AsyncRefineFluent extends FluentOverride {
	method: (predicate: (value: this['value']) => boolean | PromiseLike<boolean>) => Next<this, this['value'], ErrorOf<AsyncRefineStep<this['value']>>>
}
export const refineAsync = /* @__PURE__ */ defineValidationStepFactory('refineAsync', { mode: 'async' })
	.description('Async predicate refinement')
	.contract<AsyncRefineContract>()
	.failureDocs({ predicateFailed: { description: 'Predicate returned false' } })
	.implement(({ step }) => <I>(predicate: (value: I) => boolean | PromiseLike<boolean>) => {
		if (typeof predicate !== 'function')
			throw new TypeError('Expected callable predicate')
		return step<{ I: I }>(async ({ value, success, fail }) => {
			const result = await predicate(value)
			if (typeof result !== 'boolean')
				throw new TypeError('Expected boolean predicate result')
			return result ? success(value) : fail('predicateFailed', { value })
		})
	})
	.fluentOverride<AsyncRefineFluent>()
	.build()
