import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface ConversionFailure<V> { conversionFailed: { value: V, error: unknown } }
interface Contract extends ValidationContract, ArgumentsDependent, Dependent {
	params: [] | [radix: number]
	// The unbound readonly args allow unknown, while an actual mutable radix tuple
	// (including a possible radix branch) requires a numeric receiver.
	input: [Extract<this['args'], [number]>] extends [never] ? unknown : number | bigint
	output: string
	failures: ConversionFailure<this['currentInput']>
}
const toStringFactory = /* @__PURE__ */ defineValidationStepFactory('toString', { mode: 'sync' })
	.description('Convert with native String semantics, or format a number or bigint in a radix.')
	.contract<Contract>()
	.failureDocs({ conversionFailed: { description: 'Native conversion threw' } })
	.dependent()
	.implement(({ step }) => <const A extends Contract['params']>(...args: A) => {
		const [radix] = args
		if (args.length && (!Number.isInteger(radix) || radix! < 2 || radix! > 36))
			throw new TypeError('Expected integer radix between 2 and 36')
		return step<A>(({ value, success, fail }) => {
			let converted: string
			try {
				converted = args.length === 0 ? String(value) : typeof value === 'bigint' ? BigInt.prototype.toString.call(value, radix) : Number.prototype.toString.call(value, radix)
			}
			catch (error) {
				return fail('conversionFailed', { value, error })
			}
			return success(converted)
		})
	})
	.build()
export const toString = /* @__PURE__ */ bindInternalLeafHelpers(toStringFactory)
