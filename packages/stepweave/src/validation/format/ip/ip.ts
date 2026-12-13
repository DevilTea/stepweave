import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { addressVersion } from '../ip-shared'

type Version<A extends readonly unknown[]> = A extends readonly [] ? undefined : A[0]
interface IpFailure<V, N> { notIp: { value: V, version: N } }
interface IpContract extends ValidationContract, ArgumentsDependent, Dependent {
	params: [version?: 4 | 6]
	input: string
	output: this['currentInput']
	failures: IpFailure<this['currentInput'], Version<this['args']>>
}
const ipFactory = /* @__PURE__ */ defineValidationStepFactory('ip', { mode: 'sync' })
	.description('IPv4 or IPv6 address text')
	.contract<IpContract>()
	.failureDocs({ notIp: { description: 'Expected IP address of configured version' } })
	.dependent()
	.implement(({ step }) => <const A extends IpContract['params']>(...args: A) => {
		const version = args[0] as Version<A> & (4 | 6 | undefined)
		if (args.length > 1 || (version !== undefined && version !== 4 && version !== 6))
			throw new TypeError('Expected IP version 4 or 6')
		return step<A>(({ value, success, fail }) => {
			const actual = addressVersion(value)
			return actual !== 0 && (version === undefined || actual === version) ? success(value) : fail('notIp', { value, version })
		})
	})
	.build()
export const ip = /* @__PURE__ */ bindInternalLeafHelpers(ipFactory)
