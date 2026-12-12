import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { LengthBearing } from '../../measurement/shared'
import { success } from '../../../index'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { registerLowering } from '../../../internal/lowering'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { projectedFailure } from '../../lowering'

interface MinLengthFailure<V, N> { notMinLength: { value: V, minimum: N, length: number } }
interface MinLengthContract extends ValidationContract, Dependent, ArgumentsDependent {
	params: [minimum: number]
	input: LengthBearing
	output: this['currentInput']
	failures: MinLengthFailure<this['currentInput'], this['args'][0]>
}
function evaluate<T extends LengthBearing, N extends number, S, F>(value: T, minimum: N, accept: (value: T) => S, reject: (code: 'notMinLength', payload: MinLengthFailure<T, N>['notMinLength']) => F): S | F {
	const length = value.length
	return length >= minimum ? accept(value) : reject('notMinLength', { value, minimum, length })
}
const minLengthFactory = /* @__PURE__ */ defineValidationStepFactory('minLength', { mode: 'sync' })
	.description('Expected length at least the minimum')
	.contract<MinLengthContract>()
	.failureDocs({ notMinLength: { description: 'Expected length at least the minimum' } })
	.dependent()
	.implement(({ step }) => <const A extends MinLengthContract['params']>(...args: A) => registerLowering(step<A>(({ value, success, fail }) => evaluate(value, args[0], success, fail)), () => typeof args[0] === 'number' ? value => evaluate(value, args[0], success, projectedFailure) : undefined))
	.build()
export const minLength = /* @__PURE__ */ bindInternalLeafHelpers(minLengthFactory)
