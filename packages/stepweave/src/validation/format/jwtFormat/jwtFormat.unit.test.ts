import type { ErrorOf, Output } from '../../../index'
import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { it, vi } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { jwtFormat } from './jwtFormat'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
function enc(text: string) {
	return Buffer.from(text)
		.toString('base64url')
}
const json = (value: unknown) => enc(JSON.stringify(value))
const token = (header: unknown, payload: unknown, signature = 'c2ln') => [json(header), json(payload), signature].join('.')
it('validates only compact syntax, without authenticating claims or signature', () => {
	const step = jwtFormat()
	for (const value of [token({ alg: 'HS256' }, { name: '台灣', exp: 0 }), token({ alg: 'private-alg' }, {}), token({ alg: 'none' }, {}, ''), token({ alg: 'HS256', b64: true }, {}), `${enc('{"alg":"none","alg":"HS256"}')}.${json({})}.Zg`]) assert.deepEqual(step.run(success(value)), success(value))
	const invalidBytes = Buffer.from([0x7B, 0x22, 0xC0, 0x22, 0x7D])
		.toString('base64url')
	for (const value of [token({ alg: 'none' }, {}), token({ alg: 'HS256' }, {}, ''), token({ alg: 'HS256' }, {}, 'Zh'), token({ alg: 'HS256', b64: false }, {}), token({ alg: 'HS256', b64: 'true' }, {}), token({ alg: '' }, {}), token({ alg: 1 }, {}), token({}, {}), token({ alg: 'HS256' }, null), token({ alg: 'HS256' }, []), token(['HS256'], {}), 'a.b.c.d.e', '', `${enc('\uFEFF{"alg":"HS256"}')}.${json({})}.Zg`, [invalidBytes, json({}), 'Zg'].join('.'), [json({ alg: 'HS256' }), invalidBytes, 'Zg'].join('.')]) assert.deepEqual(step.run(success(value)), failure([{ path: [], cause: { code: 'notJwtFormat', payload: { value } } }]))
	assert.deepEqual(step.definition.params, [])
	assert.deepEqual(step.definition.failures, ['notJwtFormat'])
})
it('requires an own alg and a decoding platform', () => {
	const step = jwtFormat()
	const value = token({}, {})
	try {
		// eslint-disable-next-line no-extend-native -- Verify inherited alg is not accepted; restored in finally.
		Object.defineProperty(Object.prototype, 'alg', { value: 'HS256', configurable: true })
		assert.deepEqual(step.run(success(value)), failure([{ path: [], cause: { code: 'notJwtFormat', payload: { value } } }]))
	}
	finally { Reflect.deleteProperty(Object.prototype, 'alg') }
	for (const name of ['atob', 'TextDecoder']) {
		try {
			vi.stubGlobal(name, undefined)
			assert.throws(() => jwtFormat(), TypeError)
		}
		finally { vi.unstubAllGlobals() }
	}
})
it('preserves precise input and failure types', () => {
	const v = createBuilder({ jwtFormat })
	const p = v.input<'eyJhbGciOiJub25lIn0.e30.'>()
		.jwtFormat()
	type _Output = Check<Eq<Output<typeof p>, 'eyJhbGciOiJub25lIn0.e30.'>>
	type _Failure = Check<Eq<ErrorOf<typeof p>[number]['cause']['payload'], { value: 'eyJhbGciOiJub25lIn0.e30.' }>>
	assert.deepEqual(p.execute('eyJhbGciOiJub25lIn0.e30.'), success('eyJhbGciOiJub25lIn0.e30.'))
})
