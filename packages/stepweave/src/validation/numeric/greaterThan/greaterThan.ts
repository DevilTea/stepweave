import type { Bound, Configured, Dependent, FluentOverride, Generic, Next, Own } from '../../../index'
import type { Issues, ValidationContract } from '../../../validation-authoring'
import type { CompatibleNumericKind, Numeric, NumericKind, SingleNumericKind } from '../shared'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface GreaterThanFailure<V, N> { notGreaterThan: { value: V, minimum: N } }
interface GreaterThanContract extends ValidationContract, Generic<{ N: Numeric }>, Dependent {
	input: NumericKind<this['generics']['N']>
	output: this['currentInput']
	failures: GreaterThanFailure<this['currentInput'], this['generics']['N']>
	factory: <const N extends Numeric>(minimum: N & SingleNumericKind<N>) => Configured<Bound<GreaterThanContract, { N: N }>, 'sync'>
}
interface GreaterThanFluent extends FluentOverride {
	method: <const N extends Numeric>(minimum: N & SingleNumericKind<N> & CompatibleNumericKind<this['value'], N>) => Next<this, this['value'], Issues<Own<GreaterThanFailure<this['value'], N>>>>
}
export const greaterThan = /* @__PURE__ */ defineValidationStepFactory('greaterThan', { mode: 'sync' })
	.description('Value greater than the minimum')
	.contract<GreaterThanContract>()
	.failureDocs({ notGreaterThan: { description: 'Expected value greater than the minimum' } })
	.dependent()
	.implement(({ step }) => <const N extends Numeric>(minimum: N & SingleNumericKind<N>) => step<{ N: N }>(({ value, success, fail }) => value > minimum ? success(value) : fail('notGreaterThan', { value, minimum })))
	.fluentOverride<GreaterThanFluent>()
	.build()
