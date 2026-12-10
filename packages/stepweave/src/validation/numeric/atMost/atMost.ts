import type { Bound, Configured, Dependent, FluentOverride, Generic, Next, Own } from '../../../index'
import type { Issues, ValidationContract } from '../../../validation-authoring'
import type { CompatibleNumericKind, Numeric, NumericKind, SingleNumericKind } from '../shared'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface AtMostFailure<V, N> { notAtMost: { value: V, maximum: N } }
interface AtMostContract extends ValidationContract, Generic<{ N: Numeric }>, Dependent {
	input: NumericKind<this['generics']['N']>
	output: this['currentInput']
	failures: AtMostFailure<this['currentInput'], this['generics']['N']>
	factory: <const N extends Numeric>(maximum: N & SingleNumericKind<N>) => Configured<Bound<AtMostContract, { N: N }>, 'sync'>
}
interface AtMostFluent extends FluentOverride {
	method: <const N extends Numeric>(maximum: N & SingleNumericKind<N> & CompatibleNumericKind<this['value'], N>) => Next<this, this['value'], Issues<Own<AtMostFailure<this['value'], N>>>>
}
export const atMost = /* @__PURE__ */ defineValidationStepFactory('atMost', { mode: 'sync' })
	.description('Value at most the maximum')
	.contract<AtMostContract>()
	.failureDocs({ notAtMost: { description: 'Expected value at most the maximum' } })
	.dependent()
	.implement(({ step }) => <const N extends Numeric>(maximum: N & SingleNumericKind<N>) => step<{ N: N }>(({ value, success, fail }) => value <= maximum ? success(value) : fail('notAtMost', { value, maximum })))
	.fluentOverride<AtMostFluent>()
	.build()
