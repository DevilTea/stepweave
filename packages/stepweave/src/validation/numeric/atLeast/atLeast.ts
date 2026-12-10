import type { Bound, Configured, Dependent, FluentOverride, Generic, Next, Own } from '../../../index'
import type { Issues, ValidationContract } from '../../../validation-authoring'
import type { CompatibleNumericKind, Numeric, NumericKind, SingleNumericKind } from '../shared'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface AtLeastFailure<V, N> { notAtLeast: { value: V, minimum: N } }
interface AtLeastContract extends ValidationContract, Generic<{ N: Numeric }>, Dependent {
	input: NumericKind<this['generics']['N']>
	output: this['currentInput']
	failures: AtLeastFailure<this['currentInput'], this['generics']['N']>
	factory: <const N extends Numeric>(minimum: N & SingleNumericKind<N>) => Configured<Bound<AtLeastContract, { N: N }>, 'sync'>
}
interface AtLeastFluent extends FluentOverride {
	method: <const N extends Numeric>(minimum: N & SingleNumericKind<N> & CompatibleNumericKind<this['value'], N>) => Next<this, this['value'], Issues<Own<AtLeastFailure<this['value'], N>>>>
}
export const atLeast = /* @__PURE__ */ defineValidationStepFactory('atLeast', { mode: 'sync' })
	.description('Value at least the minimum')
	.contract<AtLeastContract>()
	.failureDocs({ notAtLeast: { description: 'Expected value at least the minimum' } })
	.dependent()
	.implement(({ step }) => <const N extends Numeric>(minimum: N & SingleNumericKind<N>) => step<{ N: N }>(({ value, success, fail }) => value >= minimum ? success(value) : fail('notAtLeast', { value, minimum })))
	.fluentOverride<AtLeastFluent>()
	.build()
