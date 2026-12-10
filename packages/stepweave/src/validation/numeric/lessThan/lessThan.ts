import type { Bound, Configured, Dependent, FluentOverride, Generic, Next, Own } from '../../../index'
import type { Issues, ValidationContract } from '../../../validation-authoring'
import type { CompatibleNumericKind, Numeric, NumericKind, SingleNumericKind } from '../shared'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface LessThanFailure<V, N> { notLessThan: { value: V, maximum: N } }
interface LessThanContract extends ValidationContract, Generic<{ N: Numeric }>, Dependent {
	input: NumericKind<this['generics']['N']>
	output: this['currentInput']
	failures: LessThanFailure<this['currentInput'], this['generics']['N']>
	factory: <const N extends Numeric>(maximum: N & SingleNumericKind<N>) => Configured<Bound<LessThanContract, { N: N }>, 'sync'>
}
interface LessThanFluent extends FluentOverride {
	method: <const N extends Numeric>(maximum: N & SingleNumericKind<N> & CompatibleNumericKind<this['value'], N>) => Next<this, this['value'], Issues<Own<LessThanFailure<this['value'], N>>>>
}
export const lessThan = /* @__PURE__ */ defineValidationStepFactory('lessThan', { mode: 'sync' })
	.description('Value less than the maximum')
	.contract<LessThanContract>()
	.failureDocs({ notLessThan: { description: 'Expected value less than the maximum' } })
	.dependent()
	.implement(({ step }) => <const N extends Numeric>(maximum: N & SingleNumericKind<N>) => step<{ N: N }>(({ value, success, fail }) => value < maximum ? success(value) : fail('notLessThan', { value, maximum })))
	.fluentOverride<LessThanFluent>()
	.build()
