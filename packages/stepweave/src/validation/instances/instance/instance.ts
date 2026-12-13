import type { ArgumentsDependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

type Constructor = abstract new (...args: never[]) => unknown
// Explicit custom hooks can accept objects (or primitives) unrelated to the class.
// Ordinary constructors do not expose Symbol.hasInstance in their static keys.
type InstanceOutput<C> = C extends Constructor
	? typeof Symbol.hasInstance extends keyof C
		? C extends { [Symbol.hasInstance]: (value: unknown) => value is infer T } ? T : unknown
		: InstanceType<C>
	: never
interface InstanceFailure<C> { notInstance: { value: unknown, expected: C } }
interface InstanceContract extends ValidationContract, ArgumentsDependent {
	params: [expected: Constructor]
	input: unknown
	output: InstanceOutput<this['args'][0]>
	failures: InstanceFailure<this['args'][0]>
}
const instanceFactory = /* @__PURE__ */ defineValidationStepFactory('instance', { mode: 'sync' })
	.description('Validate native instanceof against a configured constructor.')
	.contract<InstanceContract>()
	.failureDocs({ notInstance: { description: 'Expected instanceof match' } })
	.implement(({ step }) => <const A extends InstanceContract['params']>(...args: A) => {
		const expected = args[0]
		if (typeof expected !== 'function')
			throw new TypeError('Expected constructor')
		return step<A>(({ value, success, fail }) => value instanceof expected ? success(value as InstanceOutput<(readonly unknown[] & A)[0]>) : fail('notInstance', { value, expected }))
	})
	.build()
export const instance = /* @__PURE__ */ bindInternalLeafHelpers(instanceFactory)
