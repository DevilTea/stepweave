import type { Dependent } from '../../../index'
import type { FactoryMeta } from '../../../internal/core'
import type { ValidationContract } from '../../../validation-authoring'
import { factoryMode, getOperationIdentity, registerOperationFactory } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

const token = /^[!#$%&'+.^\w`|~-]+$/
function essence(value: string): string | null {
	const semicolon = value.indexOf(';')
	const body = semicolon < 0 ? value : value.slice(0, semicolon)
	const parts = body.split('/')
	return parts.length === 2 && parts.every(part => token.test(part)) ? body.toLowerCase() : null
}
function normalize(pattern: string): string {
	if (typeof pattern !== 'string' || pattern.includes(';'))
		throw new TypeError('Expected MIME pattern without parameters')
	if (pattern.endsWith('/*') && token.test(pattern.slice(0, -2)))
		return pattern.toLowerCase()
	const normalized = essence(pattern)
	if (normalized === null)
		throw new TypeError('Expected type/subtype or type/* MIME pattern')
	return normalized
}
interface MimeFailure<V> { notMimeType: { value: V, actual: string, expected: readonly string[] } }
interface MimeContract extends ValidationContract, Dependent {
	params: [string, ...string[]]
	input: { type: string }
	output: this['currentInput']
	failures: MimeFailure<this['currentInput']>
}
const normalizedMimeType = /* @__PURE__ */ defineValidationStepFactory('mimeType', { mode: 'sync' })
	.description('MIME type/subtype essence matching')
	.contract<MimeContract>()
	.failureDocs({ notMimeType: { description: 'Expected matching MIME type' } })
	.dependent()
	.implement(({ step }) => (...args) => {
		const expected = Object.freeze(args)
		const matches = expected.map(pattern => pattern.endsWith('/*') ? (actual: string) => actual.startsWith(pattern.slice(0, -1)) : (actual: string) => actual === pattern)
		return step(({ value, success, fail }) => {
			const actual = value.type
			const actualEssence = essence(actual)
			return actualEssence !== null && matches.some(match => match(actualEssence)) ? success(value) : fail('notMimeType', { value, actual, expected })
		})
	})
	.build()
function createMimeTypeFactory() {
	const identity = getOperationIdentity(normalizedMimeType)
	if (!identity)
		throw new TypeError('Unregistered normalized factory')
	const configure = (...patterns: [string, ...string[]]) => {
		if (!patterns.length)
			throw new TypeError('Expected at least one MIME pattern')
		const [first, ...rest] = patterns
		return normalizedMimeType(normalize(first), ...rest.map(normalize))
	}
	return registerOperationFactory(Object.defineProperty(configure, factoryMode, { value: normalizedMimeType[factoryMode] }) as typeof configure & FactoryMeta<'sync'>, identity)
}
export const mimeType = /* @__PURE__ */ createMimeTypeFactory()
