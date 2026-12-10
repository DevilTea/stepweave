import type { Dependent } from '../../../index'
import type { FactoryMeta } from '../../../internal/core'
import type { ValidationContract } from '../../../validation-authoring'
import { factoryMode, getOperationIdentity, registerOperationFactory } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface MatchFailure<V> { notMatches: { value: V, source: string, flags: string } }
interface MatchContract extends ValidationContract, Dependent {
	params: [source: string, flags: string]
	input: string
	output: this['currentInput']
	failures: MatchFailure<this['currentInput']>
}
const normalizedMatches = /* @__PURE__ */ defineValidationStepFactory('matches', { mode: 'sync' })
	.description('Pattern matching')
	.contract<MatchContract>()
	.failureDocs({ notMatches: { description: 'Pattern mismatch' } })
	.dependent()
	.implement(({ step }) => (source, flags) => {
		const regex = new RegExp(source, flags)
		return step(({ value, success, fail }) => {
			regex.lastIndex = 0
			return regex.test(value) ? success(value) : fail('notMatches', { value, source, flags })
		})
	})
	.build()

function createMatchesFactory() {
	const identity = getOperationIdentity(normalizedMatches)
	if (!identity)
		throw new TypeError('Unregistered normalized factory')
	const configure = (pattern: RegExp) => {
		if (!(pattern instanceof RegExp))
			throw new TypeError('Expected RegExp')
		const source = pattern.source
		const flags = pattern.flags
		if (typeof source !== 'string' || typeof flags !== 'string')
			throw new TypeError('Expected RegExp source and flags strings')
		return normalizedMatches(source, flags)
	}
	// Register the authoring adapter with the same operation identity; runtime sees only the snapshot.
	return registerOperationFactory(Object.defineProperty(configure, factoryMode, { value: normalizedMatches[factoryMode] }) as typeof configure & FactoryMeta<'sync'>, identity)
}

export const matches = /* @__PURE__ */ createMatchesFactory()
