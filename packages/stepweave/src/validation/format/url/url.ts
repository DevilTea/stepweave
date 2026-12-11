import type { Dependent } from '../../../index'
import type { FactoryMeta } from '../../../internal/core'
import type { ValidationContract } from '../../../validation-authoring'
import { factoryMode, getOperationIdentity, registerOperationFactory } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface ParsedURL { protocol: string }
interface URLPlatform {
	new (value: string): ParsedURL
	parse?: (value: string) => ParsedURL | null
}
interface UrlFailure<V> { notUrl: { value: V, protocols: readonly string[] } }
interface UrlContract extends ValidationContract, Dependent {
	params: string[]
	input: string
	output: this['currentInput']
	failures: UrlFailure<this['currentInput']>
}
const normalizedUrl = /* @__PURE__ */ defineValidationStepFactory('url', { mode: 'sync' })
	.description('Parseable absolute URL with allowed protocol')
	.contract<UrlContract>()
	.failureDocs({ notUrl: { description: 'Expected URL with allowed protocol' } })
	.dependent()
	.implement(({ step }) => (...args) => {
		const protocols = Object.freeze(args)
		const Platform = Reflect.get(globalThis, 'URL') as URLPlatform | undefined
		if (typeof Platform !== 'function')
			throw new TypeError('URL platform is unavailable')
		const parse = typeof Platform.parse === 'function'
			? Platform.parse.bind(Platform)
			: (value: string) => {
					try {
						return new Platform(value)
					}
					catch {
						return null
					}
				}
		return step(({ value, success, fail }) => {
			const parsed = parse(value)
			return parsed !== null && protocols.includes(parsed.protocol.slice(0, -1)) ? success(value) : fail('notUrl', { value, protocols })
		})
	})
	.build()

function createUrlFactory() {
	const identity = getOperationIdentity(normalizedUrl)
	if (!identity)
		throw new TypeError('Unregistered normalized factory')
	const configure = (...protocols: string[]) => {
		if (protocols.some(protocol => typeof protocol !== 'string' || !/^[a-z][a-z0-9+.-]*$/i.test(protocol)))
			throw new TypeError('Expected protocol names without colon')
		return normalizedUrl(...(protocols.length ? protocols.map(protocol => protocol.toLowerCase()) : ['http', 'https']))
	}
	return registerOperationFactory(Object.defineProperty(configure, factoryMode, { value: normalizedUrl[factoryMode] }) as typeof configure & FactoryMeta<'sync'>, identity)
}
export const url = /* @__PURE__ */ createUrlFactory()
