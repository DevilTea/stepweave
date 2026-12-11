import type { ErrorOf, Output } from '../../../index'
import assert from 'node:assert/strict'
import { it, vi } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { url } from './url'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
it('preserves native parseable text and matches normalized protocols', () => {
	const step = url()
	for (const value of ['https:example.com', '  https://example.com  ', 'https://exa\nmple.com', 'http://127.1', 'https://bücher.example', 'https://user:secret@example.com']) assert.deepEqual(step.run(success(value)), success(value))
	for (const value of ['/relative', 'https://', 'ftp://example.com', 'https://example.com:65536']) assert.deepEqual(step.run(success(value)), failure([{ path: [], cause: { code: 'notUrl', payload: { value, protocols: ['http', 'https'] } } }]))
	const protocols = ['HTTPS', 'FTP']
	const configured = url(...protocols)
	protocols[0] = 'http'
	assert.deepEqual(configured.definition.params, ['https', 'ftp'])
	assert(Object.isFrozen(configured.definition.params))
	assert.deepEqual(configured.run(success('ftp://example.com')), success('ftp://example.com'))
	assert.deepEqual(url('mailto')
		.run(success('mailto:a@example.com')), success('mailto:a@example.com'))
	for (const value of ['', 'https:', '1http', 'http stuff']) assert.throws(() => url(value), TypeError)
	assert.throws(() => url(1 as unknown as string), TypeError)
})
it('detects native parse, constructor fallback and absent platform', () => {
	const NativeURL = URL
	const native = vi.spyOn(NativeURL, 'parse')
	try {
		assert.deepEqual(url()
			.run(success('https://example.com')), success('https://example.com'))
		assert.equal(native.mock.calls.length, 1)
	}
	finally { native.mockRestore() }
	try {
		vi.stubGlobal('URL', class extends NativeURL { static override parse = undefined as unknown as typeof NativeURL.parse })
		const fallback = url()
		assert.deepEqual(fallback.run(success('https:example.com')), success('https:example.com'))
		assert.deepEqual(fallback.run(success('relative')), failure([{ path: [], cause: { code: 'notUrl', payload: { value: 'relative', protocols: ['http', 'https'] } } }]))
		vi.stubGlobal('URL', undefined)
		assert.throws(() => url(), TypeError)
	}
	finally { vi.unstubAllGlobals() }
})
it('retains precise input through normalized registered fluent adapter', () => {
	const p = createBuilder({ url })
		.input<'ftp://example.com'>()
		.url('FTP')
	type _Output = Check<Eq<Output<typeof p>, 'ftp://example.com'>>
	type _Failure = Check<Eq<ErrorOf<typeof p>[number]['cause']['payload'], { value: 'ftp://example.com', protocols: readonly string[] }>>
	assert.deepEqual(p.execute('ftp://example.com'), success('ftp://example.com'))
})
