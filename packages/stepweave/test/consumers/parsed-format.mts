import type { ErrorOf, Output } from 'stepweave'
import { createBuilder, success } from 'stepweave'
import { email, ip, isoDate, isoDateTime, isoTime, url } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ email, ip, isoDate, isoDateTime, isoTime, url })
const isoDatePipe = v.input<'2024-02-29'>()
	.isoDate()
type _isoDateOutput = Check<Eq<Output<typeof isoDatePipe>, '2024-02-29'>>
type _isoDateFailure = Check<Eq<ErrorOf<typeof isoDatePipe>[number]['cause'], { readonly code: 'notIsoDate', readonly payload: { value: '2024-02-29' } }>>
if (JSON.stringify(isoDatePipe.execute('2024-02-29')) !== JSON.stringify(success('2024-02-29')))
	throw new Error('isoDate runtime')
const isoTimePipe = v.input<'24:00:00'>()
	.isoTime()
type _isoTimeOutput = Check<Eq<Output<typeof isoTimePipe>, '24:00:00'>>
type _isoTimeFailure = Check<Eq<ErrorOf<typeof isoTimePipe>[number]['cause'], { readonly code: 'notIsoTime', readonly payload: { value: '24:00:00' } }>>
if (JSON.stringify(isoTimePipe.execute('24:00:00')) !== JSON.stringify(success('24:00:00')))
	throw new Error('isoTime runtime')
const isoDateTimePipe = v.input<'2024-02-29T00:00:00Z'>()
	.isoDateTime()
type _isoDateTimeOutput = Check<Eq<Output<typeof isoDateTimePipe>, '2024-02-29T00:00:00Z'>>
type _isoDateTimeFailure = Check<Eq<ErrorOf<typeof isoDateTimePipe>[number]['cause'], { readonly code: 'notIsoDateTime', readonly payload: { value: '2024-02-29T00:00:00Z' } }>>
if (JSON.stringify(isoDateTimePipe.execute('2024-02-29T00:00:00Z')) !== JSON.stringify(success('2024-02-29T00:00:00Z')))
	throw new Error('isoDateTime runtime')
const emailPipe = v.input<'a@localhost'>()
	.email()
type _emailOutput = Check<Eq<Output<typeof emailPipe>, 'a@localhost'>>
type _emailFailure = Check<Eq<ErrorOf<typeof emailPipe>[number]['cause'], { readonly code: 'notEmail', readonly payload: { value: 'a@localhost' } }>>
if (JSON.stringify(emailPipe.execute('a@localhost')) !== JSON.stringify(success('a@localhost')))
	throw new Error('email runtime')
const noVersion = v.input<'::1'>()
	.ip()
const v6 = v.input<'::1'>()
	.ip(6)
const optional: [version?: 4 | 6] = []
const _dynamic = v.input<'::1'>()
	.ip(...optional)
const u = v.input<'ftp://example.com'>()
	.url('FTP')
type _IP0 = Check<Eq<ErrorOf<typeof noVersion>[number]['cause']['payload'], { value: '::1', version: undefined }>>
type _IP6 = Check<Eq<ErrorOf<typeof v6>[number]['cause']['payload'], { value: '::1', version: 6 }>>
type _IPDynamic = Check<Eq<ErrorOf<typeof _dynamic>[number]['cause']['payload']['version'], 4 | 6 | undefined>>
type _URL = Check<Eq<ErrorOf<typeof u>[number]['cause']['payload'], { value: 'ftp://example.com', protocols: readonly string[] }>>
if (!v6.execute('::1').ok || !noVersion.execute('::1').ok || !u.execute('ftp://example.com').ok)
	throw new Error('parsed format runtime')
if (false) {
	// @ts-expect-error restricted version
	ip(5)
	// @ts-expect-error protocol must be string
	url(1)
	v.input<number>()
	// @ts-expect-error string required
		.url()
}
