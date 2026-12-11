import type { Dependent } from '../../../index'
import type { FactoryMeta } from '../../../internal/core'
import type { ValidationContract } from '../../../validation-authoring'
import { factoryMode, getOperationIdentity, registerOperationFactory } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { readDateTime, snapshotDateBound } from '../shared'

interface BeforeFailure<V> { notBefore: { value: V, boundTime: number } }
interface BeforeContract extends ValidationContract, Dependent {
	params: [boundTime: number]
	input: Date
	output: this['currentInput']
	failures: BeforeFailure<this['currentInput']>
}
const normalizedBefore = /* @__PURE__ */ defineValidationStepFactory('before', { mode: 'sync' })
	.description('Strictly before the configured Date.')
	.contract<BeforeContract>()
	.failureDocs({ notBefore: { description: 'Expected date before bound' } })
	.dependent()
	.implement(({ step }) => boundTime => step(({ value, success, fail }) => {
		const time = readDateTime(value)
		return time !== undefined && time < boundTime ? success(value) : fail('notBefore', { value, boundTime })
	}))
	.build()

function createBeforeFactory() {
	const identity = getOperationIdentity(normalizedBefore)
	if (!identity)
		throw new TypeError('Unregistered normalized factory')
	const configure = (bound: Date) => normalizedBefore(snapshotDateBound(bound))
	return registerOperationFactory(Object.defineProperty(configure, factoryMode, { value: normalizedBefore[factoryMode] }) as typeof configure & FactoryMeta<'sync'>, identity)
}

export const before = /* @__PURE__ */ createBeforeFactory()
