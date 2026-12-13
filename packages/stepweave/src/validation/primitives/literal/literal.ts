import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { Narrow, Primitive } from '../shared'
import { success } from '../../../index'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { registerLowering } from '../../../internal/lowering'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { projectedFailure } from '../../lowering'
import { requirePrimitive } from '../shared'

interface LiteralFailure<V, E> { notLiteral: { value: V, expected: E } }
interface FiniteMembers<A> { readonly kind: 'stepweave.validation/finite-members', readonly members: A }
interface LiteralContract extends ValidationContract, Dependent, ArgumentsDependent {
	params: [expected: Primitive]
	readonly evidence: FiniteMembers<this['args']>
	input: unknown
	output: Narrow<this['currentInput'], this['args'][0]>
	failures: LiteralFailure<this['currentInput'], this['args'][0]>
}
function evaluate<T, E extends Primitive, S, F>(value: T, expected: E, accept: (value: Narrow<T, E>) => S, reject: (code: 'notLiteral', payload: LiteralFailure<T, E>['notLiteral']) => F): S | F {
	return Object.is(value, expected) ? accept(value as Narrow<T, E>) : reject('notLiteral', { value, expected })
}
const literalFactory = /* @__PURE__ */ defineValidationStepFactory('literal', { mode: 'sync' })
	.description('Expected literal')
	.contract<LiteralContract>()
	.failureDocs({ notLiteral: { description: 'Value does not match the expected literal' } })
	.dependent()
	.implement(({ step }) => <const A extends LiteralContract['params']>(...args: A) => {
		if (args.length !== 1)
			throw new TypeError('Expected one literal')
		requirePrimitive(args[0])
		return registerLowering(step<A>({ evidence: Object.freeze({ kind: 'stepweave.validation/finite-members', members: Object.freeze(args) }), execute: ({ value, success, fail }) => evaluate(value, args[0], success, fail) }), () => value => evaluate(value, args[0], success, projectedFailure))
	})
	.build()
export const literal = /* @__PURE__ */ bindInternalLeafHelpers(literalFactory)
