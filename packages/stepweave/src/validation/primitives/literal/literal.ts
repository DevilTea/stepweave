import type { ArgumentsDependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { createValidationStepFactory } from '../../../validation-authoring'

type Literal = string | number | boolean | bigint | symbol | null | undefined
interface LiteralFailure<L> { notLiteral: { value: unknown, expected: L } }
interface LiteralContract extends ValidationContract, ArgumentsDependent {
	params: [expected: Literal]
	input: unknown
	output: this['args'][0]
	failures: LiteralFailure<this['args'][0]>

}
export const literal = /* @__PURE__ */ createValidationStepFactory('literal', { mode: 'sync' })
	.description('Expected literal')
	.interfaces<LiteralContract>()
	.failures({ notLiteral: { description: 'Value does not match the expected literal' } })
	.implement(({ step }) => <const A extends LiteralContract['params']>(...args: A) => step<A>(({ value, success, fail }) => Object.is(value, args[0]) ? success(args[0]) : fail('notLiteral', { value, expected: args[0] })))
	.done()
