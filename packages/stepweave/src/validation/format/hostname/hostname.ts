import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { defineValidationStepFactory } from '../../../validation-authoring'

function isHostname(value: string): boolean {
	const host = value.endsWith('.') ? value.slice(0, -1) : value
	if (host.length === 0 || host.length > 253)
		return false
	const labels = host.split('.')
	return labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)) && !/^\d+$/.test(labels.at(-1)!)
}

interface HostnameFailure<V> { notHostname: { value: V } }
interface HostnameContract extends ValidationContract, Dependent {
	input: string
	output: this['currentInput']
	failures: HostnameFailure<this['currentInput']>
}
export const hostname = /* @__PURE__ */ defineValidationStepFactory('hostname', { mode: 'sync' })
	.description('ASCII hostname text')
	.contract<HostnameContract>()
	.failureDocs({ notHostname: { description: 'Expected ascii hostname text' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => isHostname(value) ? success(value) : fail('notHostname', { value })))
	.build()
