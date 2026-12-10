import type { Dependent } from '../../../index'
import type { FactoryMeta } from '../../../internal/core'
import type { ValidationContract } from '../../../validation-authoring'
import { factoryMode, getOperationIdentity, registerOperationFactory } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { readDateTime, snapshotDateBound } from '../shared'

interface AfterFailure<V> { notAfter: { value: V, boundTime: number } }
interface AfterContract extends ValidationContract, Dependent {
	params: [boundTime: number]
	input: Date
	output: this['currentInput']
	failures: AfterFailure<this['currentInput']>
}
const normalizedAfter = /* @__PURE__ */ defineValidationStepFactory('after', { mode: 'sync' })
	.description('Strictly after the configured Date.')
	.contract<AfterContract>()
	.failureDocs({ notAfter: { description: 'Expected date after bound' } })
	.dependent()
	.implement(({ step }) => boundTime => step(({ value, success, fail }) => {
		const time = readDateTime(value)
		return time !== undefined && time > boundTime ? success(value) : fail('notAfter', { value, boundTime })
	}))
	.build()

function createAfterFactory() {
	const identity = getOperationIdentity(normalizedAfter)
	if (!identity)
		throw new TypeError('Unregistered normalized factory')
	const configure = (bound: Date) => normalizedAfter(snapshotDateBound(bound))
	return registerOperationFactory(Object.defineProperty(configure, factoryMode, { value: normalizedAfter[factoryMode] }) as typeof configure & FactoryMeta<'sync'>, identity)
}

export const after = /* @__PURE__ */ createAfterFactory()
