import type { ErrorOf, Output } from 'stepweave'
import { createBuilder, success } from 'stepweave'
import { array, base64, base64Url, cuid2, hex, hostname, mac, nanoid, string, ulid, uuid } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ array, string, base64, base64Url, hex, nanoid, cuid2, ulid, uuid, mac, hostname })
const base64Pipe = v.input<'Zg=='>()
	.base64()
type _base64Output = Check<Eq<Output<typeof base64Pipe>, 'Zg=='>>
type _base64Error = Check<Eq<ErrorOf<typeof base64Pipe>[number]['cause'], { readonly code: 'notBase64', readonly payload: { value: 'Zg==' } }>>
if (JSON.stringify(base64Pipe.execute('Zg==')) !== JSON.stringify(success('Zg==')))
	throw new Error('base64 packed runtime mismatch')
if (false) {
	v.input<number>()
	// @ts-expect-error format requires string
		.base64()
}
const base64UrlPipe = v.input<'Zg'>()
	.base64Url()
type _base64UrlOutput = Check<Eq<Output<typeof base64UrlPipe>, 'Zg'>>
type _base64UrlError = Check<Eq<ErrorOf<typeof base64UrlPipe>[number]['cause'], { readonly code: 'notBase64Url', readonly payload: { value: 'Zg' } }>>
if (JSON.stringify(base64UrlPipe.execute('Zg')) !== JSON.stringify(success('Zg')))
	throw new Error('base64Url packed runtime mismatch')
if (false) {
	v.input<number>()
	// @ts-expect-error format requires string
		.base64Url()
}
const hexPipe = v.input<'f'>()
	.hex()
type _hexOutput = Check<Eq<Output<typeof hexPipe>, 'f'>>
type _hexError = Check<Eq<ErrorOf<typeof hexPipe>[number]['cause'], { readonly code: 'notHex', readonly payload: { value: 'f' } }>>
if (JSON.stringify(hexPipe.execute('f')) !== JSON.stringify(success('f')))
	throw new Error('hex packed runtime mismatch')
if (false) {
	v.input<number>()
	// @ts-expect-error format requires string
		.hex()
}
const nanoidPipe = v.input<'a'>()
	.nanoid()
type _nanoidOutput = Check<Eq<Output<typeof nanoidPipe>, 'a'>>
type _nanoidError = Check<Eq<ErrorOf<typeof nanoidPipe>[number]['cause'], { readonly code: 'notNanoid', readonly payload: { value: 'a' } }>>
if (JSON.stringify(nanoidPipe.execute('a')) !== JSON.stringify(success('a')))
	throw new Error('nanoid packed runtime mismatch')
if (false) {
	v.input<number>()
	// @ts-expect-error format requires string
		.nanoid()
}
const cuid2Pipe = v.input<'a0'>()
	.cuid2()
type _cuid2Output = Check<Eq<Output<typeof cuid2Pipe>, 'a0'>>
type _cuid2Error = Check<Eq<ErrorOf<typeof cuid2Pipe>[number]['cause'], { readonly code: 'notCuid2', readonly payload: { value: 'a0' } }>>
if (JSON.stringify(cuid2Pipe.execute('a0')) !== JSON.stringify(success('a0')))
	throw new Error('cuid2 packed runtime mismatch')
if (false) {
	v.input<number>()
	// @ts-expect-error format requires string
		.cuid2()
}
const ulidPipe = v.input<'7ZZZZZZZZZZZZZZZZZZZZZZZZZ'>()
	.ulid()
type _ulidOutput = Check<Eq<Output<typeof ulidPipe>, '7ZZZZZZZZZZZZZZZZZZZZZZZZZ'>>
type _ulidError = Check<Eq<ErrorOf<typeof ulidPipe>[number]['cause'], { readonly code: 'notUlid', readonly payload: { value: '7ZZZZZZZZZZZZZZZZZZZZZZZZZ' } }>>
if (JSON.stringify(ulidPipe.execute('7ZZZZZZZZZZZZZZZZZZZZZZZZZ')) !== JSON.stringify(success('7ZZZZZZZZZZZZZZZZZZZZZZZZZ')))
	throw new Error('ulid packed runtime mismatch')
if (false) {
	v.input<number>()
	// @ts-expect-error format requires string
		.ulid()
}
const uuidPipe = v.input<'123e4567-e89b-12d3-a456-426614174000'>()
	.uuid()
type _uuidOutput = Check<Eq<Output<typeof uuidPipe>, '123e4567-e89b-12d3-a456-426614174000'>>
type _uuidError = Check<Eq<ErrorOf<typeof uuidPipe>[number]['cause'], { readonly code: 'notUuid', readonly payload: { value: '123e4567-e89b-12d3-a456-426614174000' } }>>
if (JSON.stringify(uuidPipe.execute('123e4567-e89b-12d3-a456-426614174000')) !== JSON.stringify(success('123e4567-e89b-12d3-a456-426614174000')))
	throw new Error('uuid packed runtime mismatch')
if (false) {
	v.input<number>()
	// @ts-expect-error format requires string
		.uuid()
}
const macPipe = v.input<'00:1A:2B:3C:4D:5E'>()
	.mac()
type _macOutput = Check<Eq<Output<typeof macPipe>, '00:1A:2B:3C:4D:5E'>>
type _macError = Check<Eq<ErrorOf<typeof macPipe>[number]['cause'], { readonly code: 'notMac', readonly payload: { value: '00:1A:2B:3C:4D:5E' } }>>
if (JSON.stringify(macPipe.execute('00:1A:2B:3C:4D:5E')) !== JSON.stringify(success('00:1A:2B:3C:4D:5E')))
	throw new Error('mac packed runtime mismatch')
if (false) {
	v.input<number>()
	// @ts-expect-error format requires string
		.mac()
}
const hostnamePipe = v.input<'localhost'>()
	.hostname()
type _hostnameOutput = Check<Eq<Output<typeof hostnamePipe>, 'localhost'>>
type _hostnameError = Check<Eq<ErrorOf<typeof hostnamePipe>[number]['cause'], { readonly code: 'notHostname', readonly payload: { value: 'localhost' } }>>
if (JSON.stringify(hostnamePipe.execute('localhost')) !== JSON.stringify(success('localhost')))
	throw new Error('hostname packed runtime mismatch')
if (false) {
	v.input<number>()
	// @ts-expect-error format requires string
		.hostname()
}
const nested = v.array(v.string()
	.base64Url())
const bad = nested.execute(['Zg', 'Zh'])
if (JSON.stringify(bad) !== JSON.stringify({ ok: false, error: [{ path: [1], cause: { code: 'notBase64Url', payload: { value: 'Zh' } } }] }))
	throw new Error('nested format issue path')
const aliased = createBuilder({ encoded: base64 })
	.input<'Zg=='>()
	.encoded()
type _Alias = Check<Eq<Output<typeof aliased>, 'Zg=='>>
if (!aliased.execute('Zg==').ok)
	throw new Error('alias failed')
