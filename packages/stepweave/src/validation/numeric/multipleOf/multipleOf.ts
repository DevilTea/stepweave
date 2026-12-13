import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { Numeric, NumericArgsValid, NumericInput } from '../shared'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface MultipleOfFailure<V, N> { notMultipleOf: { value: V, divisor: N } }
interface MultipleOfContract extends ValidationContract, ArgumentsDependent, Dependent {
	params: [divisor: number] | [divisor: bigint]
	readonly argsValid: NumericArgsValid<this['args']>
	input: NumericInput<this['args']>
	output: this['currentInput']
	failures: MultipleOfFailure<this['currentInput'], this['args'][0]>
}

// A finite Number's canonical decimal representation is coefficient * 10^exponent.
function decimalParts(value: number): [coefficient: bigint, exponent: number] {
	const text = String(Math.abs(value))
	const e = text.indexOf('e')
	const mantissa = e < 0 ? text : text.slice(0, e)
	const exponent = e < 0 ? 0 : Number(text.slice(e + 1))
	const dot = mantissa.indexOf('.')
	return [BigInt(mantissa.replace('.', '')), exponent - (dot < 0 ? 0 : mantissa.length - dot - 1)]
}

function createMatches(divisor: Numeric): (value: Numeric) => boolean {
	if (typeof divisor === 'bigint') {
		if (divisor === 0n)
			throw new TypeError('multipleOf() divisor must not be zero')
		return value => typeof value === 'bigint' && value % divisor === 0n
	}
	if (!Number.isFinite(divisor) || divisor === 0)
		throw new TypeError('multipleOf() number divisor must be finite and non-zero')

	const [coefficient, exponent] = decimalParts(divisor)
	const safeDivisor = Number.isSafeInteger(divisor)
	return (value) => {
		if (typeof value !== 'number' || !Number.isFinite(value))
			return false
		if (value === 0)
			return true
		// Binary and decimal divisibility agree for safe-integer pairs.
		if (safeDivisor && Number.isSafeInteger(value))
			return value % divisor === 0
		const [n, e] = decimalParts(value)
		const delta = e - exponent
		return delta >= 0
			? (n * 10n ** BigInt(delta)) % coefficient === 0n
			: n % (coefficient * 10n ** BigInt(-delta)) === 0n
	}
}

const multipleOfFactory = /* @__PURE__ */ defineValidationStepFactory('multipleOf', { mode: 'sync' })
	.description('Exact multiple of the divisor')
	.contract<MultipleOfContract>()
	.failureDocs({ notMultipleOf: { description: 'Expected an exact multiple of the divisor' } })
	.dependent()
	.implement(({ step }) => <const A extends MultipleOfContract['params']>(...args: A) => {
		const matches = createMatches(args[0])
		return step<A>(({ value, success, fail }) => matches(value) ? success(value) : fail('notMultipleOf', { value, divisor: args[0] }))
	})
	.build()
// A closed kernel that returns one fresh Result, so its helpers are bound
// once at setup like minLength.
export const multipleOf = /* @__PURE__ */ bindInternalLeafHelpers(multipleOfFactory)
