import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { canonicalBase64 } from '../base64-shared'

interface JwtFailure<V> { notJwtFormat: { value: V } }
interface JwtContract extends ValidationContract, Dependent {
	input: string
	output: this['currentInput']
	failures: JwtFailure<this['currentInput']>
}
interface Decoder {
	decode: (bytes: Uint8Array) => string
}
interface DecoderPlatform {
	new (label: string, options: { fatal: boolean, ignoreBOM: boolean }): Decoder
}
function createMatcher(): (value: string) => boolean {
	const Platform = Reflect.get(globalThis, 'TextDecoder') as DecoderPlatform | undefined
	const atob = Reflect.get(globalThis, 'atob') as ((value: string) => string) | undefined
	if (typeof Platform !== 'function' || typeof atob !== 'function')
		throw new TypeError('JWT format decoding platform is unavailable')
	const decodeBase64 = atob.bind(globalThis)
	const decoder = new Platform('utf-8', { fatal: true, ignoreBOM: true })
	function decodeObject(segment: string): Record<string, unknown> | null {
		const padded = segment.replace(/-/g, '+')
			.replace(/_/g, '/')
			.padEnd(Math.ceil(segment.length / 4) * 4, '=')
		const bytes = Uint8Array.from(decodeBase64(padded), character => character.charCodeAt(0))
		const value: unknown = JSON.parse(decoder.decode(bytes))
		return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null
	}
	return (value) => {
		const segments = value.split('.')
		if (segments.length !== 3)
			return false
		const [header, payload, signature] = segments as [string, string, string]
		if (header === '' || payload === '' || !segments.every(segment => canonicalBase64(segment, true)))
			return false
		try {
			const h = decodeObject(header)
			if (!h || !Object.hasOwn(h, 'alg') || typeof h.alg !== 'string' || h.alg.length === 0 || (Object.hasOwn(h, 'b64') && h.b64 !== true))
				return false
			return decodeObject(payload) !== null && (h.alg === 'none' ? signature === '' : signature !== '')
		}
		catch {
			return false
		}
	}
}
const jwtFormatFactory = /* @__PURE__ */ defineValidationStepFactory('jwtFormat', { mode: 'sync' })
	.description('Compact JWS JWT format only; not authentication')
	.contract<JwtContract>()
	.failureDocs({ notJwtFormat: { description: 'Expected compact JWT format' } })
	.dependent()
	.implement(({ step }) => () => {
		const matches = createMatcher()
		return step(({ value, success, fail }) => matches(value) ? success(value) : fail('notJwtFormat', { value }))
	})
	.build()
export const jwtFormat = /* @__PURE__ */ bindInternalLeafHelpers(jwtFormatFactory)
