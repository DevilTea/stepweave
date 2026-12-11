import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { Narrow, Primitive } from '../shared'
import { defineValidationStepFactory } from '../../../validation-authoring'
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
export const literal = /* @__PURE__ */ defineValidationStepFactory('literal', { mode: 'sync' })
	.description('Expected literal')
	.contract<LiteralContract>()
	.failureDocs({ notLiteral: { description: 'Value does not match the expected literal' } })
	.dependent()
	.implement(({ step }) => <const A extends LiteralContract['params']>(...args: A) => {
		if (args.length !== 1)
			throw new TypeError('Expected one literal')
		requirePrimitive(args[0])
		return step<A>({ evidence: Object.freeze({ kind: 'stepweave.validation/finite-members', members: Object.freeze(args) }), execute: ({ value, success, fail }) => Object.is(value, args[0]) ? success(value as Parameters<typeof success>[0]) : fail('notLiteral', { value, expected: args[0] }) })
	})
	.build()
